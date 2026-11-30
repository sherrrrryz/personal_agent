import { useLayoutEffect, useRef, type RefObject } from 'react'

/** The two custom properties the onboarding page reads its block padding and its `scroll-padding` from. */
const headerSize = '--onboarding-header-size'
const barSize = '--onboarding-bar-size'
/** The inline size of the bottom end corner (返回上一步 and ⋯), which the bottom bar keeps clear on both sides. */
const fabSize = '--onboarding-fab-size'

/**
 * The onboarding top bar and its bottom bar (the interview's composer) float
 * over the page (D-54), so the page keeps their room at its two ends: this
 * writes the block size of each onto the onboarding root as a custom
 * property, and follows them as they change — the composer grows with what is
 * typed, the bottom bar is empty on the steps that have none. It writes the
 * inline size of the bottom end corner too (返回上一步 and the ⋯ button): the
 * bottom bar keeps that room on both sides, so its centred composer narrows
 * rather than run under the corner in a narrow window (D-57 as amended
 * 2026-11-29: 返回上一步 is there outside the tour too). Measured sizes
 * of what is on screen, not design values; the shell does the same for its
 * bars (`src/shell/use-bar-sizes.ts`).
 *
 * Without `ResizeObserver` (jsdom) nothing is written and the page has no
 * padding of this kind.
 */
export function useOnboardingBars(): RefObject<HTMLDivElement | null> {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = root.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const header = element.querySelector<HTMLElement>(':scope > [data-onboarding-header]')
    const bar = element.querySelector<HTMLElement>(':scope > [data-onboarding-bar]')
    const fab = element.querySelector<HTMLElement>(':scope > [data-onboarding-fab]')
    const measure = () => {
      element.style.setProperty(headerSize, `${header?.offsetHeight ?? 0}px`)
      element.style.setProperty(barSize, `${bar?.offsetHeight ?? 0}px`)
      element.style.setProperty(fabSize, `${fab?.offsetWidth ?? 0}px`)
    }
    // Before the first paint, so the page never starts under the top bar.
    measure()
    const observer = new ResizeObserver(measure)
    if (header) observer.observe(header)
    if (bar) observer.observe(bar)
    if (fab) observer.observe(fab)
    return () => observer.disconnect()
  }, [])
  return root
}
