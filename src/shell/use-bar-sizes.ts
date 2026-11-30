import { useLayoutEffect, useRef, type RefObject } from 'react'

/** The two custom properties `main` reads its block padding and its `scroll-padding` from. */
const headerSize = '--shell-header-size'
const barSize = '--shell-bar-size'
/** The docked chat's inline size (D-68), on the document element: a window portalled out of the shell stands beside it. */
const dockSize = '--shell-dock-size'

/**
 * The header and the chat bar lie over `main` (D-47), so `main` must keep
 * their room at its two ends: this writes the block size of each onto the
 * shell as a custom property, and follows them as they change — the header
 * wraps, the bar grows with what is typed and with the in-place panel.
 * Measured sizes of what is on screen, not design values.
 *
 * The bar's size is also written on the document element, where a window
 * portalled out of the shell reads it to stand above the bar (D-62). Docked at
 * the inline end (D-68) the bar lies over nothing: its block size counts as
 * zero, and its inline size is written instead (`--shell-dock-size`), for the
 * window to stand beside it.
 *
 * The bar's row is the shell's sibling (D-68). `hasBar` says whether it is
 * rendered and `docked` where it stands: the effect runs again when either
 * changes. Without `ResizeObserver` (jsdom) nothing is written
 * and `main` has no padding of this kind.
 */
export function useBarSizes(hasBar: boolean, docked = false): RefObject<HTMLDivElement | null> {
  const shell = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = shell.current
    if (!root || typeof ResizeObserver === 'undefined') return
    // The header's row: the header and, while the tour runs, 返回上一步 beside it (D-71).
    const header = root.querySelector<HTMLElement>(':scope > [data-shell-top]')
    const bar = hasBar ? (root.parentElement?.querySelector<HTMLElement>(':scope > [data-shell-bar]') ?? null) : null
    // The bar's size on the document too: a window portalled out of the shell stands above the bar (D-62).
    const page = root.ownerDocument.documentElement
    const measure = () => {
      const block = bar && !docked ? bar.offsetHeight : 0
      root.style.setProperty(headerSize, `${header?.offsetHeight ?? 0}px`)
      root.style.setProperty(barSize, `${block}px`)
      page.style.setProperty(barSize, `${block}px`)
      page.style.setProperty(dockSize, `${bar && docked ? bar.offsetWidth : 0}px`)
    }
    // Before the first paint, so the page never starts under the header.
    measure()
    const observer = new ResizeObserver(measure)
    if (header) observer.observe(header)
    if (bar) observer.observe(bar)
    return () => {
      observer.disconnect()
      page.style.removeProperty(barSize)
      page.style.removeProperty(dockSize)
    }
  }, [hasBar, docked])
  return shell
}
