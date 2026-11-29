import { useCallback, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Outlet } from 'react-router'

import { focusRing } from '@/components/actions/focus-ring'
import { SidebarProvider } from '@/components/navigation'
import { useT } from '@/i18n'

import { AppSidebar } from './AppSidebar'
import { ShellBesideWindowContext, ShellChatBarWindowContext, tabIntoWindow } from './chat-bar-window'
import { CameFromContext, usePreviousEntry } from './in-app-history'
import { useShellRoute } from './route'
import { ShellHeaderSlotContext } from './header-slot'
import { shellPanelClass } from './panel'
import { ShellHeader } from './ShellHeader'
import type { ShellSlots } from './slots'
import { useBarSizes } from './use-bar-sizes'
import { expandedQuery, useMediaQuery } from './use-media'
import { usePageHeading } from './use-page-heading'

// Hidden until it takes focus, then drawn over the corner of the page.
const skipClass = `sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:inline-flex focus:items-center focus:rounded-md focus:border focus:bg-background focus:px-3 focus:underline focus:underline-offset-4 ${focusRing}`

// Over the kit's overlays (`z-50`) — the window's scrim — but back under them while a dialog opened
// from the window (a sheet, a confirmation) is open: Base UI marks the window `data-nested-dialog-open`.
const raisedBar = 'z-60 [body:has([data-nested-dialog-open])_&]:z-10'

/**
 * What surrounds every screen (spec part 2 § Shell). Inside the shell: a skip
 * link, the sidebar at the inline start, then a column of header, `main` and
 * the bottom row. All three stand in the one cell of a grid: `main` is the one
 * part that scrolls and fills the cell, the header is laid at its start and
 * the bottom row at its end — both frosted surfaces (D-47), so the page
 * scrolls beneath them. Neither is taken out of the flow. `main` keeps their
 * room as padding and as `scroll-padding` (`useBarSizes` measures both), so
 * the first and last content and the focused element are never left under a
 * bar.
 * A bare route (onboarding, `/dev/*`, not-found) gets `main` alone —
 * `route.ts` says which is which.
 *
 * Size classes (spec part 1 § Responsive): expanded — sidebar open; medium —
 * icon rail; compact — the kit's sheet, opened from the header. The trigger at
 * the top of the sidebar (D-53) switches open and rail; that choice lasts until
 * the size class changes.
 *
 * A window that keeps the chat bar in use (功能设置, D-62; `useChatBarWindow`)
 * makes the rest of the shell inert while it is open and lifts the bar's row
 * over its scrim, so the bar stays in view and in use beside it.
 *
 * `slots` replaces what the route and the chat provide — for a test.
 */
export function Shell({ slots }: { slots?: ShellSlots }) {
  const t = useT('shell')
  const route = useShellRoute()
  // Before the bare branch: the copy of the history must see every move (D-53).
  const previous = usePreviousEntry(route.chrome === 'app')
  const cameFrom = previous?.app ? previous.pathname : null
  const { main, heading } = usePageHeading()
  // The header's slot for the open screen's own controls (D-50).
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null)

  const expanded = useMediaQuery(expandedQuery)
  const [choice, setChoice] = useState<{
    expanded: boolean
    open: boolean
  } | null>(null)
  // A choice made in one size class is forgotten when the class changes.
  if (choice && choice.expanded !== expanded) setChoice(null)
  const open = choice && choice.expanded === expanded ? choice.open : expanded

  const { chatBar: ChatBar, sidebarRecent } = slots ?? route.slots
  const shell = useBarSizes(route.chrome !== 'bare' && Boolean(ChatBar))

  // Windows open that keep the chat bar in use (功能设置, D-62): while there is one, everything else
  // in the shell is inert and the bar's row rises over the window's scrim.
  const [windows, setWindows] = useState(0)
  const registerWindow = useCallback(() => {
    setWindows((count) => count + 1)
    return () => setWindows((count) => count - 1)
  }, [])
  const besideWindow = windows > 0
  const tabOut = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!besideWindow || event.key !== 'Tab' || event.shiftKey || event.defaultPrevented) return
    if (tabIntoWindow(event.currentTarget, event.target)) event.preventDefault()
  }

  if (route.chrome === 'bare') {
    return (
      <CameFromContext value={cameFrom}>
        <main id="main" ref={main} tabIndex={-1}>
          <Outlet />
        </main>
      </CameFromContext>
    )
  }

  const skip = (event: MouseEvent) => {
    // Focus moves; the address keeps no `#main` for the router to carry along.
    event.preventDefault()
    main.current?.focus()
  }

  return (
    <ShellChatBarWindowContext value={ChatBar ? registerWindow : null}>
      <a href="#main" className={skipClass} onClick={skip} inert={besideWindow}>
        {t('skip')}
      </a>
      <CameFromContext value={cameFrom}>
        <ShellHeaderSlotContext value={headerSlot}>
          <SidebarProvider open={open} onOpenChange={(next) => setChoice({ expanded, open: next })}>
            {/* A box of its own for `inert` (D-62): the guided tour sets and clears it on the sidebar's panel (D-60). */}
            <div className="contents" inert={besideWindow}>
              <AppSidebar recent={sidebarRecent} />
            </div>
            <div
              ref={shell}
              className="grid h-svh min-w-0 flex-1 grid-cols-1 grid-rows-1 overflow-x-clip overflow-y-auto"
              data-shell=""
            >
              <ShellHeader heading={heading} cameFromApp={cameFrom !== null} slot={setHeaderSlot} inert={besideWindow} />
              {/*
                Sideways the page is cut, not scrolled: a screen that is too wide
                then fails the matrix as clipped text instead of passing with a
                scroll bar nobody looked for. The minimum keeps `main` reachable
                in a short window; the column scrolls as a whole when even that
                does not fit. `isolate`: nothing a screen stacks rises over the
                two bars. The padding is the bars' room, the scroll padding keeps
                a focused control out from under them.
              */}
              <main
                id="main"
                ref={main}
                tabIndex={-1}
                inert={besideWindow}
                className="relative isolate col-start-1 row-start-1 min-h-48 scroll-pt-(--shell-header-size) scroll-pb-(--shell-bar-size) overflow-x-clip overflow-y-auto pt-(--shell-header-size) pb-(--shell-bar-size)"
              >
                <Outlet />
              </main>
              {ChatBar && (
                // A transparent row with room around a floating panel (D-50); the room lets clicks through to the page.
                // Beside a window (D-62) it rises over the window's scrim (the kit's overlays stand at `z-50`), and
                // goes back under while a dialog opened from the window is open over it.
                <div
                  className={`pointer-events-none col-start-1 row-start-1 self-end p-2 ${besideWindow ? raisedBar : 'z-10'}`}
                  data-shell-bar=""
                  data-beside-window={besideWindow || undefined}
                  onKeyDown={tabOut}
                >
                  <div className={shellPanelClass} data-shell-panel="" data-guide="chat">
                    <ShellBesideWindowContext value={besideWindow}>
                      <ChatBar />
                    </ShellBesideWindowContext>
                  </div>
                </div>
              )}
            </div>
          </SidebarProvider>
        </ShellHeaderSlotContext>
      </CameFromContext>
    </ShellChatBarWindowContext>
  )
}
