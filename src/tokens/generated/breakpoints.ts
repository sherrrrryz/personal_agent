// generated — do not edit. Source: tokens/ · build: npm run tokens:build (scripts/build-tokens.mjs)

/** The breakpoint tokens, as CSS lengths for media and container queries. */
export const breakpoints = {
  md: '48rem',
  lg: '64rem',
  xl: '80rem',
} as const

export type Breakpoint = keyof typeof breakpoints
