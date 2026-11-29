import { createContext, use, useEffect } from 'react'

/**
 * Registers a window that keeps the chat bar in use while it is open; returns
 * the function that unregisters it. Held by the shell; `null` outside it.
 */
export const ShellChatBarWindowContext = createContext<(() => () => void) | null>(null)

/** Whether such a window is open now: the chat bar offers what fits beside 功能设置 (D-63). Held by the shell. */
export const ShellBesideWindowContext = createContext(false)

/** Whether a window that keeps the chat bar in use (功能设置) is open: for the bar. */
export function useBesideWindow(): boolean {
  return use(ShellBesideWindowContext)
}

/**
 * For a window over the page that leaves the chat bar in view and in use
 * (功能设置, D-62: owner, "在功能设置页面，也需要支持用户与ai沟通，主页面上的聊天框要一直显示").
 * While `open`, the shell makes everything but the chat bar inert — the skip
 * link, the sidebar, the header and `main` — and lifts the bar's row over the
 * window's scrim (but under any dialog opened from the window). The window
 * itself is to be non-modal and stand above the bar: `Dialog`'s
 * `besideChatBar`.
 *
 * Returns whether there is a chat bar to keep: `false` outside the shell, on
 * a bare route and in a test without the chat — the window is then an
 * ordinary modal dialog.
 */
export function useChatBarWindow(open: boolean): boolean {
  const register = use(ShellChatBarWindowContext)
  useEffect(() => {
    if (!register || !open) return
    return register()
  }, [register, open])
  return register !== null
}

// What Tab stops at, near enough for the bar and the window: neither holds a radio group or an iframe,
// and what they hide they hide with `hidden` (a closed panel, a tab's panel) or leave unrendered.
const tabbableSelector =
  'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'

// While focus is outside a non-modal popup, the kit parks its controls out of the Tab order
// (`tabindex="-1"`, the old value kept in `data-tabindex`) and restores them once focus is back inside.
function tabbables(within: Element): HTMLElement[] {
  return [...within.querySelectorAll<HTMLElement>(`${tabbableSelector}, [data-tabindex]`)].filter(
    (element) => (element.tabIndex >= 0 || element.hasAttribute('data-tabindex')) && !element.closest('[inert], [hidden]'),
  )
}

/**
 * Tab from the bar's last stop into the window beside it (D-62). The window
 * is non-modal and portalled to the end of the page; the kit hands Tab out of
 * it on to the bar, and Shift+Tab from the bar's first stop back into it, but
 * a Tab out of the bar would wrap past it to the bar's first stop again.
 * Returns whether focus moved.
 */
export function tabIntoWindow(bar: Element, from: EventTarget | null): boolean {
  const window = bar.ownerDocument.querySelector('[data-beside-chat-bar]')
  if (!window || tabbables(bar).at(-1) !== from) return false
  const first = tabbables(window)[0]
  if (!first) return false
  first.focus()
  return true
}
