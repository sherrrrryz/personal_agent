import { ArrowLeftIcon, FlaskConicalIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { Breadcrumb, SidebarTrigger, useSidebar, type Crumb } from '@/components/navigation'
import { useLocale, useT } from '@/i18n'
import { useRuntimeState } from '@/runtime'

import { ancestorsOf } from './crumbs'
import { previewKey, useDevice } from './device'
import { shellPanelClass } from './panel'
import { StartOver } from './StartOver'
import { StepBack } from './StepBack'

const panelClass = `${shellPanelClass} flex flex-wrap items-center gap-x-2 gap-y-1 px-2 py-1`

/**
 * The header (spec part 2 § Shell): the back arrow, breadcrumb, the slot the
 * open screen fills with its own controls (`useShellHeaderSlot`, D-50) and —
 * while a state is forced (`?preview=` in the address) — a line that says so,
 * with 恢复正常, so a forced state is never read as a defect. It is laid over
 * the start of `main` as a floating panel (D-50): a transparent row with room
 * around the panel, the panel itself frosted (D-47), rounded on every corner
 * and ringed like a card. The transparent room lets clicks through to the
 * page. The classes that place the row in the shell's grid cell are here; the
 * shell keeps its room in `main`.
 *
 * The prototype controls that stood at the end of the panel (时间推进, 状态预览,
 * 重新开始) are gone (D-71). In their place, while the guided tour runs on the
 * shell, the tour's 返回上一步 stands at the end of the row, a panel of its own
 * beside the header (`StepBack`): the header itself may be inert — held away by
 * the tour (D-60) or beside 功能设置's window (D-62) — and 返回上一步 never is.
 * While no tour runs, 重新体验 stands there instead (`StartOver`, D-74): the
 * prototype from first use again, onboarding's welcome first.
 *
 * 返回 (D-53, 从哪来回哪去): when the entry before this one is a screen of
 * the app she came from (`cameFromApp`, from the shell's copy of the history), one step back
 * along the history; otherwise — a direct address, a reload, the first screen
 * after onboarding — up to the breadcrumb's level above, in place of this
 * entry; on a top-level screen with neither it is not drawn. The sidebar's
 * own trigger sits at the top of the sidebar; only the compact size class,
 * where the sidebar is a sheet off the canvas, keeps a trigger here to open it.
 *
 * One row with room; when the breadcrumb and the screen's controls do not
 * fit, the controls move under the breadcrumb, and the preview line always takes a row of its own. `heading`
 * is the open page's `h1`: the breadcrumb's last level.
 */
export function ShellHeader({
  heading,
  cameFromApp,
  slot,
  inert = false,
}: {
  heading: string
  /** The entry before this one is a screen of the app (`usePreviousEntry`). */
  cameFromApp: boolean
  slot?: (element: HTMLDivElement | null) => void
  /** Out of use while a window beside the chat bar is open (D-62). */
  inert?: boolean
}) {
  const t = useT('shell')
  const common = useT('common')
  const { locale } = useLocale()
  const state = useRuntimeState()
  const { pathname } = useLocation()
  const [message, setMessage] = useState('')
  const device = useDevice(setMessage)
  const navigate = useNavigate()
  const { mode } = useSidebar()

  const { ancestors, fallback } = ancestorsOf(pathname, state, locale, {
    topics: t('nav.topics'),
    settings: t('nav.settings'),
  })
  const crumbs: Crumb[] = [
    ...ancestors.map(({ label, to }) => ({ label, render: <Link to={to} /> })),
    { label: heading || fallback || common('app.name') },
  ]
  const parent = ancestors.at(-1)
  const back = cameFromApp ? () => void navigate(-1) : parent ? () => void navigate(parent.to, { replace: true }) : undefined

  return (
    // The row in the shell's grid cell: the header and, beside it, 返回上一步 — or, while no tour runs, 重新体验. The row stacks nothing itself, so
    // each keeps its own level against the page and the kit's overlays.
    <div className="pointer-events-none col-start-1 row-start-1 flex items-start gap-2 self-start p-2" data-shell-top="">
      <header className="pointer-events-none relative z-10 min-w-0 flex-1" data-shell-header="" inert={inert}>
        <div className={panelClass} data-shell-panel="">
          {mode === 'sheet' && <SidebarTrigger />}
          {back && (
            <Button variant="ghost" size="icon" aria-label={common('action.back')} onClick={back}>
              <ArrowLeftIcon aria-hidden="true" />
            </Button>
          )}
          <div className="flex min-w-0 grow basis-32">
            <Breadcrumb items={crumbs} />
          </div>
          <div className="ms-auto flex max-w-full min-w-0 flex-wrap items-center gap-2">
            {/* The open screen's own controls (D-50: a module's 模块设置 and 立即运行), through a portal. */}
            <div ref={slot} className="flex flex-wrap items-center gap-2 empty:hidden" data-shell-slot="" />
          </div>
          {device.preview !== 'normal' && (
            <div className="flex basis-full flex-wrap items-center gap-x-2 gap-y-1 px-2 text-sm" data-shell-preview="">
              <div className="flex min-w-0 items-center gap-2">
                <FlaskConicalIcon aria-hidden="true" className="size-4 shrink-0" />
                <p className="min-w-0 wrap-anywhere">
                  {t('device.previewing', {
                    state: t(previewKey[device.preview]),
                  })}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => device.setPreview('normal')}>
                {t('device.restore')}
              </Button>
            </div>
          )}
        </div>
        {/* What the preview line just did, for a screen reader: politely, without moving focus. */}
        <p role="status" className="sr-only">
          {message}
        </p>
      </header>
      <StepBack />
      <StartOver onStartOver={device.restart} inert={inert} />
    </div>
  )
}
