import { RotateCcwIcon } from 'lucide-react'

import { Button } from '@/components/actions'
import { useT } from '@/i18n'

import { shellPanelClass } from './panel'
import { useTourRunning } from './tour'

/**
 * 重新体验 (D-74, amending D-71): at the top end corner of the shell, where
 * 返回上一步 stands while the guided tour runs, and only while it does not —
 * once the tour is over (完成 and its dialog, D-69), or on a visit that opens
 * the app without it (a reload, a direct address). The two are never drawn
 * together. Drawn as 返回上一步 is: a ghost button in a frosted panel of its
 * own beside the header's.
 *
 * It starts the prototype over from first use, as 重新开始 in the removed
 * menu did (`useDevice().restart`): the first scene, onboarding not done, the
 * shop's colour and logo, conversations, pins and what she built all gone,
 * nothing of the runtime left in storage — and on to the welcome, where the
 * welcome dialog opens and, closed, starts the tour again. No confirmation
 * (owner's brief). The language stays.
 *
 * Unlike 返回上一步 it is an ordinary control of the header's row: under the
 * kit's overlays, and out of use with the header beside 功能设置's window
 * (`inert`, D-62).
 */
export function StartOver({ onStartOver, inert = false }: { onStartOver: () => void; inert?: boolean }) {
  const t = useT('shell')
  const running = useTourRunning()
  if (running) return null
  return (
    <div className={`${shellPanelClass} relative z-10 shrink-0 p-1`} data-shell-start-over="" inert={inert}>
      <Button variant="ghost" onClick={onStartOver}>
        <RotateCcwIcon aria-hidden="true" />
        {t('tour.startOver')}
      </Button>
    </div>
  )
}
