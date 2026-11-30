#!/usr/bin/env node
/**
 * Token build — `npm run tokens:build`.
 *
 * Reads the one token source (tokens/, W3C DTCG JSON) with Style Dictionary
 * and writes the generated outputs:
 *
 *   src/tokens/generated/tokens.css      :root (primitives + semantic, light),
 *                                        .dark (the roles that have a mode),
 *                                        @theme (breakpoints, as literals)
 *   src/tokens/generated/breakpoints.ts  the same breakpoints as constants
 *   src/tokens/generated/motion.ts       the motion tokens as milliseconds, for timers
 *   src/tokens/generated/brands.ts       the brand palettes' names (D-66)
 *
 * Brand palettes (D-66) are a second mode axis on the semantic tier: each is
 * a pair of files, tokens/semantic/brand/<name>.json (light) and
 * <name>.dark.json, that re-points the same few roles (primary, ring, the
 * charts, the sidebar's primary, accent and ring). They are emitted as
 * `[data-brand="<name>"]` blocks after `.dark`, plus `stock`, which puts the
 * stock values of those roles back (so a preview of 默认 inside a branded page
 * shows the stock colours). The attribute works on <html> and on any element.
 *
 * Tiers are folders: tokens/primitive/ holds raw values, tokens/semantic/
 * holds aliases of primitives only. Modes exist on the semantic tier only:
 * `<type>.json` is the default (light) mode, `<type>.dark.json` the dark one.
 * The build fails when a tier rule is broken or a mode has a gap.
 *
 * CSS names (recorded in docs/design/TOKENS.md § One source):
 *   primitive  a.b.c           → --primitive-a-b-c
 *   semantic   color.<role>    → --<role>            (shadcn/ui's names)
 *   semantic   radius.base     → --radius            (shadcn/ui's name)
 *   semantic   anything else   → --a-b-c
 *
 * Rules: docs/design/TOKENS.md. Never edit the generated files by hand.
 */
import { realpathSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import StyleDictionary from 'style-dictionary'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = 'src/tokens/generated/'

/** Source files, in output order. No glob: the order is part of the output. */
export const SOURCES = {
  primitive: [
    'tokens/primitive/color.json',
    'tokens/primitive/dimension.json',
    'tokens/primitive/font.json',
    'tokens/primitive/motion.json',
    'tokens/primitive/texture.json',
  ],
  semantic: [
    'tokens/semantic/color.json',
    'tokens/semantic/dimension.json',
    'tokens/semantic/font.json',
    'tokens/semantic/motion.json',
    'tokens/semantic/texture.json',
  ],
  dark: ['tokens/semantic/color.dark.json'],
}

/** The brand palettes (D-66), in output order. `stock` is not a file: it is the base values of the roles the palettes change. */
export const BRANDS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink']

/** Each brand palette's two files: light and dark. */
export const BRAND_SOURCES = Object.fromEntries(
  BRANDS.map((brand) => [brand, { light: `tokens/semantic/brand/${brand}.json`, dark: `tokens/semantic/brand/${brand}.dark.json` }]),
)

const HEADER =
  'generated — do not edit. Source: tokens/ · build: npm run tokens:build (scripts/build-tokens.mjs)'

const ALIAS = /^\{([^{}]+)\}$/
const GENERIC_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'emoji',
  'math',
  'fangsong',
])

const sourcePath = (token) => relative(ROOT, token.filePath).split('\\').join('/')
const tierOf = (token) => (sourcePath(token).startsWith('tokens/primitive/') ? 'primitive' : 'semantic')
const pathKey = (token) => token.path.join('.')
const aliasTarget = (token) => {
  const value = token.original.$value
  const match = typeof value === 'string' ? ALIAS.exec(value) : null
  return match ? match[1] : null
}

/** The CSS custom-property name of a token. */
export function cssName(path, tier) {
  if (tier === 'primitive') return `--primitive-${path.join('-')}`
  if (path[0] === 'color') return `--${path.slice(1).join('-')}`
  if (path.join('.') === 'radius.base') return '--radius'
  return `--${path.join('-')}`
}

/** A raw (primitive) value as CSS text. */
function rawCss(token) {
  const value = token.original.$value
  switch (token.$type) {
    case 'color': {
      if (value?.colorSpace !== 'oklch' || !Array.isArray(value.components))
        throw new Error(`${pathKey(token)}: a colour is { colorSpace: "oklch", components: [l, c, h] }`)
      const alpha = value.alpha === undefined || value.alpha === 1 ? '' : ` / ${value.alpha}`
      return `oklch(${value.components.join(' ')}${alpha})`
    }
    case 'dimension': {
      if (typeof value?.value !== 'number' || !['px', 'rem'].includes(value.unit))
        throw new Error(`${pathKey(token)}: a dimension is { value, unit: "px" | "rem" }`)
      return `${value.value}${value.unit}`
    }
    case 'duration': {
      if (typeof value?.value !== 'number' || value.unit !== 'ms')
        throw new Error(`${pathKey(token)}: a duration is { value, unit: "ms" }`)
      return `${value.value}ms`
    }
    case 'fontFamily':
      return [value]
        .flat()
        .map((family) => (GENERIC_FAMILIES.has(family) ? family : JSON.stringify(family)))
        .join(', ')
    case 'string':
    case 'number':
      return String(value)
    default:
      throw new Error(`${pathKey(token)}: no CSS output is defined for $type "${token.$type}"`)
  }
}

/** A semantic value as CSS text: a var() of the primitive, scaled if the token says so. */
function aliasCss(token, primitives) {
  const target = primitives.get(aliasTarget(token))
  const reference = `var(${cssName(target.path, 'primitive')})`
  const scale = token.$extensions?.['pa.scale']
  if (scale === undefined || scale === 1) return reference
  if (typeof scale !== 'number')
    throw new Error(`${pathKey(token)}: $extensions["pa.scale"] must be a number`)
  return `calc(${reference} * ${scale})`
}

/** Tier and mode rules. Throws on the first set of problems found. */
function validate(tokens, darkTokens, brandTokens = []) {
  const problems = []
  const primitives = new Map()
  for (const token of tokens) if (tierOf(token) === 'primitive') primitives.set(pathKey(token), token)

  for (const token of primitives.values())
    if (aliasTarget(token)) problems.push(`${pathKey(token)}: a primitive holds a raw value, not an alias`)

  const checkSemantic = (token, mode) => {
    const target = aliasTarget(token)
    const label = `${pathKey(token)}${mode}`
    if (!target) problems.push(`${label}: a semantic token holds an alias, never a raw value`)
    else if (!primitives.has(target)) problems.push(`${label}: {${target}} is not a primitive`)
    else if (primitives.get(target).$type !== token.$type)
      problems.push(`${label}: $type "${token.$type}" differs from {${target}} ("${primitives.get(target).$type}")`)
  }
  const semantic = tokens.filter((token) => tierOf(token) === 'semantic')
  for (const token of semantic) checkSemantic(token, '')
  for (const token of darkTokens) checkSemantic(token, ' (dark)')

  // Every colour role has a value in every mode. System colours have no mode.
  const moded = (token) => token.$type === 'color'
  const light = new Set(semantic.filter(moded).map(pathKey))
  const dark = new Set(darkTokens.map(pathKey))
  for (const key of light) if (!dark.has(key)) problems.push(`${key}: no dark value`)
  for (const key of dark) if (!light.has(key)) problems.push(`${key}: a dark value without a light one`)

  // Brand palettes (D-66): every palette re-points the same roles, in both modes, and only roles that exist.
  const brandRoles = brandTokens.length > 0 ? brandTokens[0].light.map(pathKey) : []
  for (const { brand, light: lightBrand, dark: darkBrand } of brandTokens) {
    for (const token of lightBrand) checkSemantic(token, ` (brand ${brand})`)
    for (const token of darkBrand) checkSemantic(token, ` (brand ${brand}, dark)`)
    for (const [mode, list] of [['light', lightBrand], ['dark', darkBrand]]) {
      const keys = list.map(pathKey)
      for (const key of keys) if (!light.has(key)) problems.push(`brand ${brand} (${mode}): ${key} is not a colour role`)
      if (keys.join(' ') !== brandRoles.join(' '))
        problems.push(`brand ${brand} (${mode}): re-points ${keys.join(', ')}; every palette re-points ${brandRoles.join(', ')}, in that order`)
    }
  }

  if (problems.length > 0)
    throw new Error(`tokens:build — ${problems.length} problem(s) in the token source:\n  ${problems.join('\n  ')}`)
  return { primitives, semantic, brandRoles }
}

const declarations = (lines) => lines.map(([name, value]) => `  ${name}: ${value};`).join('\n')

function formatCss({ dictionary, options }) {
  const { primitives, semantic, brandRoles } = validate(dictionary.allTokens, options.darkTokens, options.brandTokens)
  const roleSet = new Set(brandRoles)
  const values = (list) => declarations(list.map((token) => [cssName(token.path, 'semantic'), aliasCss(token, primitives)]))
  const palette = (brand, light, dark) => [
    `[data-brand="${brand}"] {`,
    values(light),
    '}',
    '',
    `.dark[data-brand="${brand}"],`,
    `.dark [data-brand="${brand}"] {`,
    values(dark),
    '}',
    '',
  ]
  const ofRoles = (list) => brandRoles.map((key) => list.find((token) => pathKey(token) === key))
  const brands = [
    '/* Brand palettes (D-66): on <html> they re-theme the app; on any element, that element and what is in it. */',
    ...palette('stock', ofRoles(semantic.filter((token) => roleSet.has(pathKey(token)))), ofRoles(options.darkTokens)),
    ...options.brandTokens.flatMap(({ brand, light, dark }) => palette(brand, light, dark)),
  ]
  const breakpoints = [...primitives.values()].filter((token) => token.path[0] === 'breakpoint')
  const emitted = [...primitives.values()].filter((token) => token.path[0] !== 'breakpoint')

  return [
    `/* ${HEADER} */`,
    '',
    ':root {',
    '  /* primitive — never referenced outside this file */',
    declarations(emitted.map((token) => [cssName(token.path, 'primitive'), rawCss(token)])),
    '',
    '  /* semantic — light (default) */',
    declarations(semantic.map((token) => [cssName(token.path, 'semantic'), aliasCss(token, primitives)])),
    '}',
    '',
    '.dark {',
    declarations(options.darkTokens.map((token) => [cssName(token.path, 'semantic'), aliasCss(token, primitives)])),
    '}',
    '',
    ...brands,
    '/* Breakpoints are literals: a media or container query cannot read a custom property. */',
    '@theme {',
    declarations(breakpoints.map((token) => [`--${token.path.join('-')}`, rawCss(token)])),
    '}',
    '',
  ].join('\n')
}

function formatBreakpoints({ dictionary }) {
  const breakpoints = dictionary.allTokens.filter(
    (token) => tierOf(token) === 'primitive' && token.path[0] === 'breakpoint',
  )
  return [
    `// ${HEADER}`,
    '',
    '/** The breakpoint tokens, as CSS lengths for media and container queries. */',
    'export const breakpoints = {',
    ...breakpoints.map((token) => `  ${token.path[1]}: '${rawCss(token)}',`),
    '} as const',
    '',
    'export type Breakpoint = keyof typeof breakpoints',
    '',
  ].join('\n')
}

/** The semantic `motion.*` tokens as nested constants: `motion.reply.beat` → `motion.reply.beat`, in milliseconds. */
function formatMotion({ dictionary }) {
  const tree = {}
  for (const token of dictionary.allTokens) {
    if (tierOf(token) !== 'semantic' || token.path[0] !== 'motion') continue
    const target = dictionary.allTokens.find(
      (each) => tierOf(each) === 'primitive' && pathKey(each) === aliasTarget(token),
    )
    const value = target?.original.$value
    if (typeof value?.value !== 'number' || value.unit !== 'ms')
      throw new Error(`${pathKey(token)}: a motion token points at a duration in ms`)
    const keys = token.path.slice(1)
    let node = tree
    for (const key of keys.slice(0, -1)) node = node[key] ??= {}
    node[keys.at(-1)] = value.value
  }
  const lines = (node, indent) =>
    Object.entries(node).flatMap(([key, value]) =>
      typeof value === 'number'
        ? [`${indent}${key}: ${value},`]
        : [`${indent}${key}: {`, ...lines(value, `${indent}  `), `${indent}},`],
    )
  return [
    `// ${HEADER}`,
    '',
    '/** The motion tokens, in milliseconds — for timers; CSS reads the custom properties. */',
    'export const motion = {',
    ...lines(tree, '  '),
    '} as const',
    '',
  ].join('\n')
}

function formatBrands() {
  return [
    `// ${HEADER}`,
    '',
    '/** The brand palettes (D-66): `stock` (the base values), then one per `tokens/semantic/brand/<name>.json`. */',
    `export const brandPalettes = [${['stock', ...BRANDS].map((brand) => `'${brand}'`).join(', ')}] as const`,
    '',
    'export type BrandPalette = (typeof brandPalettes)[number]',
    '',
  ].join('\n')
}

const absolute = (files) => files.map((file) => join(ROOT, file))
const LOG = { verbosity: 'silent', warnings: 'error' }
/** Style Dictionary's own collision check runs on these names, so two tokens can never share one. */
const TRANSFORMS = {
  'pa/name': { type: 'name', transform: (token) => cssName(token.path, tierOf(token)) },
}

/** The values of a mode (dark, a brand palette), resolved by their own Style Dictionary run over the primitives. */
async function loadModeTokens(files) {
  const sd = new StyleDictionary({
    usesDtcg: true,
    log: LOG,
    include: absolute(SOURCES.primitive),
    source: absolute(files),
    hooks: { transforms: TRANSFORMS },
    platforms: { web: { transforms: ['pa/name'] } },
  })
  const { allTokens } = await sd.getPlatformTokens('web')
  return allTokens.filter((token) => token.isSource)
}

async function createBuild() {
  const darkTokens = await loadModeTokens(SOURCES.dark)
  const brandTokens = []
  for (const brand of BRANDS)
    brandTokens.push({
      brand,
      light: await loadModeTokens([BRAND_SOURCES[brand].light]),
      dark: await loadModeTokens([BRAND_SOURCES[brand].dark]),
    })
  return new StyleDictionary({
    usesDtcg: true,
    log: LOG,
    source: absolute([...SOURCES.primitive, ...SOURCES.semantic]),
    hooks: {
      transforms: TRANSFORMS,
      formats: {
        'pa/css': formatCss,
        'pa/breakpoints-ts': formatBreakpoints,
        'pa/motion-ts': formatMotion,
        'pa/brands-ts': formatBrands,
      },
    },
    platforms: {
      web: {
        transforms: ['pa/name'],
        buildPath: join(ROOT, OUT_DIR) + '/',
        files: [
          { destination: 'tokens.css', format: 'pa/css', options: { darkTokens, brandTokens } },
          { destination: 'breakpoints.ts', format: 'pa/breakpoints-ts' },
          { destination: 'motion.ts', format: 'pa/motion-ts' },
          { destination: 'brands.ts', format: 'pa/brands-ts' },
        ],
      },
    },
  })
}

/** The generated files as text, keyed by repo-relative path. Writes nothing. */
export async function renderTokens() {
  const sd = await createBuild()
  const files = await sd.formatPlatform('web')
  return Object.fromEntries(
    files.map(({ destination, output }) => [relative(ROOT, destination).split('\\').join('/'), String(output)]),
  )
}

/** Writes the generated files. */
export async function buildTokens() {
  const sd = await createBuild()
  await sd.buildAllPlatforms()
  return Object.keys(await renderTokens())
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  try {
    for (const file of await buildTokens()) console.log(`tokens:build — wrote ${file}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
