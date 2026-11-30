// Reads the token source (tokens/, DTCG JSON) for tests: the flat token list
// with tier and mode, and the resolved colour of a role in a mode.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { BRAND_SOURCES, SOURCES } from '../../scripts/build-tokens.mjs'

export const REPO_ROOT = join(import.meta.dirname, '..', '..')

export type Mode = 'light' | 'dark'
export type Tier = 'primitive' | 'semantic'

export interface SourceToken {
  /** Dot-separated path, e.g. `color.muted-foreground`. */
  path: string
  tier: Tier
  /** The mode the file belongs to; primitives and unmoded tokens are `light`. */
  mode: Mode
  type: string | undefined
  value: unknown
  extensions: Record<string, unknown> | undefined
  file: string
  /** The brand palette the token belongs to (D-66); unset for the base theme. */
  brand?: string
}

interface Group {
  [key: string]: unknown
}

function flatten(group: Group, trail: string[], inherited: string | undefined, out: Omit<SourceToken, 'tier' | 'mode' | 'file'>[]) {
  const type = (group.$type as string | undefined) ?? inherited
  if ('$value' in group) {
    out.push({
      path: trail.join('.'),
      type,
      value: group.$value,
      extensions: group.$extensions as Record<string, unknown> | undefined,
    })
    return out
  }
  for (const [key, child] of Object.entries(group))
    if (!key.startsWith('$')) flatten(child as Group, [...trail, key], type, out)
  return out
}

function load(files: readonly string[], tier: Tier, mode: Mode): SourceToken[] {
  return files.flatMap((file) =>
    flatten(JSON.parse(readFileSync(join(REPO_ROOT, file), 'utf8')) as Group, [], undefined, []).map((token) => ({
      ...token,
      tier,
      mode,
      file,
    })),
  )
}

/** Every token of the source: primitives, semantic (light) and semantic (dark), then the brand palettes' (D-66), marked with `brand`. */
export function readTokens(): SourceToken[] {
  const brands = Object.entries(BRAND_SOURCES as Record<string, { light: string; dark: string }>).flatMap(([brand, files]) => [
    ...load([files.light], 'semantic', 'light').map((token) => ({ ...token, brand })),
    ...load([files.dark], 'semantic', 'dark').map((token) => ({ ...token, brand })),
  ])
  return [
    ...load(SOURCES.primitive, 'primitive', 'light'),
    ...load(SOURCES.semantic, 'semantic', 'light'),
    ...load(SOURCES.dark, 'semantic', 'dark'),
    ...brands,
  ]
}

/** Lightness, chroma and hue of an OKLCH colour. */
export type Oklch = readonly [lightness: number, chroma: number, hue: number]

const ALIAS = /^\{([^{}]+)\}$/

/** The path an alias value points at, or `null` for a raw value. */
export function aliasTarget(value: unknown): string | null {
  return typeof value === 'string' ? (ALIAS.exec(value)?.[1] ?? null) : null
}

/** The raw primitive a semantic colour (`color.<role>`) points at in a mode: OKLCH components and opacity. */
export function resolveRawColor(
  path: string,
  mode: Mode,
  tokens: SourceToken[] = readTokens(),
): { oklch: Oklch; alpha: number } {
  const token = tokens.find(
    (candidate) => candidate.tier === 'semantic' && candidate.mode === mode && candidate.path === path && candidate.brand === undefined,
  )
  if (!token) throw new Error(`No semantic token ${path} in ${mode} mode`)
  const target = aliasTarget(token.value)
  const primitive = tokens.find((candidate) => candidate.tier === 'primitive' && candidate.path === target)
  const value = primitive?.value as { colorSpace?: string; components?: number[]; alpha?: number } | undefined
  if (value?.colorSpace !== 'oklch' || value.components?.length !== 3)
    throw new Error(`${path} (${mode}) does not resolve to an OKLCH primitive`)
  return { oklch: [value.components[0], value.components[1], value.components[2]], alpha: value.alpha ?? 1 }
}
