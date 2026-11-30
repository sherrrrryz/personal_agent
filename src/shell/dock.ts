import { createContext, use, useLayoutEffect } from 'react'

import { breakpoints } from '@/tokens/generated/breakpoints'

/**
 * Tells the shell whether the chat is docked at the inline end (D-68). Held by
 * the shell; `null` outside it.
 */
export const ShellDockContext = createContext<((docked: boolean) => void) | null>(null)

/**
 * Below this width the shell folds its sidebar to the icon rail while the chat
 * is docked (D-68), so the page keeps a readable measure between the two.
 */
export const roomyQuery = `(width >= ${breakpoints.xl})`

/**
 * For the chat bar (D-68: owner, "当用户点击发送后，聊天框自动展开到右侧，把主页面里的内容挤开一些位置"):
 * while `docked`, the shell stands the bar's row at the inline end as a column
 * of its own — the page narrows to make room — instead of over the bottom of
 * the page. Before paint, so the conversation never shows a frame at the bottom
 * first. A no-op outside the shell.
 */
export function useShellDock(docked: boolean): void {
  const set = use(ShellDockContext)
  useLayoutEffect(() => {
    if (!set) return
    set(docked)
    return () => set(false)
  }, [set, docked])
}
