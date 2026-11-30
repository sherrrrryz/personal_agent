// generated — do not edit. Source: tokens/ · build: npm run tokens:build (scripts/build-tokens.mjs)

/** The brand palettes (D-66): `stock` (the base values), then one per `tokens/semantic/brand/<name>.json`. */
export const brandPalettes = ['stock', 'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink'] as const

export type BrandPalette = (typeof brandPalettes)[number]
