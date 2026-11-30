import { Button } from '@/components/actions'
import { Dialog } from '@/components/containers'
import { useT } from '@/i18n'

export type TourEndDialogProps = {
  open: boolean
  /** She has read it: 自由体验, the close button, Escape or a press outside. */
  onClose: () => void
}

/**
 * The end of the guided tour (D-69): opened by 完成 in the tip on its last
 * step, a `Dialog` with the owner's words to whoever is trying the prototype,
 * as the owner wrote them. The tour is already over under it — the lock is
 * off and nothing is held away — so however it closes, she explores freely,
 * focus on the page's heading (完成, which opened it, is gone; the heading
 * takes focus as on a change of page, and Tab goes on from there). Nothing keeps
 * it: a reload does not bring it back.
 */
export function TourEndDialog({ open, onClose }: TourEndDialogProps) {
  const t = useT('onboarding')
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      returnFocus={() => document.querySelector<HTMLElement>('main#main h1')}
      title={t('guide.end.title')}
      description={t('guide.end.body')}
      footer={<Button onClick={onClose}>{t('guide.end.close')}</Button>}
    />
  )
}
