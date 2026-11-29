import { BotIcon, FlaskConicalIcon, MousePointerClickIcon, StoreIcon, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/actions'
import { Dialog } from '@/components/containers'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/data-display'
import { useT } from '@/i18n'

const points: Array<{ key: 'role' | 'agent' | 'tour' | 'prototype'; icon: LucideIcon }> = [
  { key: 'role', icon: StoreIcon },
  { key: 'agent', icon: BotIcon },
  { key: 'tour', icon: MousePointerClickIcon },
  { key: 'prototype', icon: FlaskConicalIcon },
]

export type IntroDialogProps = {
  open: boolean
  /** She has read it: 开始体验, the close button, Escape or a press outside. */
  onStart: () => void
}

/**
 * The welcome before the first run (D-56): a `Dialog` over step 1 that says
 * who she plays (周岚, the manager of a pet-grooming shop), what the AI is for
 * (screens and workflows built to her needs), how the guided tour works (only
 * what it points to can be clicked; free to explore after), and that the
 * prototype has no AI — every reply and flow is written in advance. However
 * it closes, the interview starts.
 */
export function IntroDialog({ open, onStart }: IntroDialogProps) {
  const t = useT('onboarding')
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onStart()
      }}
      size="roomy"
      focus="dialog"
      title={t('intro.title')}
      description={t('intro.description')}
      footer={<Button onClick={onStart}>{t('intro.start')}</Button>}
    >
      <ItemGroup aria-label={t('intro.points')}>
        {points.map(({ key, icon: Icon }) => (
          <Item key={key} data-intro-point={key}>
            <ItemMedia variant="icon">
              <Icon aria-hidden="true" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{t(`intro.${key}.title`)}</ItemTitle>
              <ItemDescription>{t(`intro.${key}.body`)}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </Dialog>
  )
}
