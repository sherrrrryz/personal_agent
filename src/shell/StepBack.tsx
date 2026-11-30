import { Undo2Icon } from 'lucide-react'

import { Button } from '@/components/actions'
import { useT } from '@/i18n'

import { shellPanelClass } from './panel'
import { useShellTour } from './tour'

/**
 * 返回上一步 of the guided tour on the shell (D-71, amending D-57 and D-60):
 * at the top end corner, where the prototype controls stood, a floating panel
 * of its own beside the header's. It takes the tour one step back, and that
 * step plays again — from the first shell step, back to 完成 on onboarding's
 * step 3 (`ShellTour.back`).
 *
 * Usable in every state of the tour (owner: "所有情况下都可以点击"): it stands
 * outside every region the tour holds away (`[data-shell-header]` and the
 * rest are inert while a step is not about them), outside what 功能设置's
 * window makes inert (D-62), the lock lets it through (`data-guide-free`), and
 * it is stacked over the kit's overlays and the raised chat bar (`z-70`, with
 * the guide's tips, which come later in the page and so stay over it — a tip
 * with no control in it lets the pointer through, `src/index.css`). Never
 * disabled. Not drawn while no tour runs on the shell: there is no step of
 * the tour to go back to, and the header's 返回 (D-53) is the way back along
 * the screens — a control that does nothing is not offered (D-53 (4)). Once
 * the tour is over, 重新体验 stands in its place (`StartOver`, D-74).
 */
export function StepBack() {
  const t = useT('shell')
  const tour = useShellTour()
  if (!tour) return null
  return (
    <div className={`${shellPanelClass} relative z-70 shrink-0 p-1`} data-guide-free="" data-shell-back="">
      <Button variant="ghost" onClick={tour.back}>
        <Undo2Icon aria-hidden="true" />
        {t('tour.back')}
      </Button>
    </div>
  )
}
