import { BriefcaseIcon, HouseIcon } from 'lucide-react'
import { useEffect, useId } from 'react'
import { useNavigate } from 'react-router'

import { Badge } from '@/components/feedback'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/data-display'
import { Grid, Page, Section } from '@/components/layout'
import { useT } from '@/i18n'
import { useRuntimeState } from '@/runtime'

import { useGuide } from './guide-steps'
import { IntroDialog } from './IntroDialog'
import { onboardingPaths, useOnboarding } from './paths'

/**
 * `onboarding.welcome` — the first step (D-66): who the AI is, in two
 * sentences, and which way to build it — 个人生活 or 工作. The prototype shows
 * only work: 个人生活 is drawn, named and reachable by Tab, but disabled, and
 * says why. 工作 leads to the brand step.
 *
 * A first run opens under the welcome dialog (D-56, `IntroDialog`; moved here
 * from the interview by D-66): once, not on re-entry (which opens the
 * interview directly) and not under a forced state preview. Closing it starts
 * the guided tour (D-57), whose first tip points at 工作; its 返回 from there
 * opens the dialog again.
 */
export function WelcomeStep() {
  const t = useT('onboarding')
  const navigate = useNavigate()
  const preview = useRuntimeState((state) => state.preview)
  const { introduced, setIntroduced } = useOnboarding()
  const guide = useGuide()
  const intro = !introduced && preview === 'normal'
  // Each card is named by its title and described by its line (and 个人生活 by why it is unavailable).
  const id = useId()
  const part = (card: 'life' | 'work', what: 'title' | 'body' | 'reason') => `${id}-${card}-${what}`

  // The tour's 返回 (D-57): from its first tip, the welcome opens again; from the brand step, nothing to put back.
  const { onRewind } = guide
  useEffect(() => {
    onRewind((to) => {
      if (to === 'welcome') setIntroduced(false)
    })
    return () => onRewind(null)
  }, [onRewind, setIntroduced])

  return (
    <Page title={t('welcome.title')} description={t('welcome.description')} width="prose">
      <Section title={t('welcome.direction')} level={2} gap="sm">
        <Grid min="3xs" max={2} gap="sm">
          {/*
            Disabled, but still a button she can reach and hear (`aria-disabled`): its name, that it is
            unavailable, and why (D-66).
          */}
          <Item
            variant="card"
            render={
              <button
                type="button"
                aria-disabled="true"
                aria-labelledby={part('life', 'title')}
                aria-describedby={`${part('life', 'body')} ${part('life', 'reason')}`}
              />
            }
            data-direction="life"
          >
            <ItemMedia variant="icon">
              <HouseIcon aria-hidden="true" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle id={part('life', 'title')}>{t('welcome.life.title')}</ItemTitle>
              <ItemDescription id={part('life', 'body')}>{t('welcome.life.body')}</ItemDescription>
              <div className="flex">
                <Badge variant="secondary" id={part('life', 'reason')}>
                  {t('welcome.life.disabled')}
                </Badge>
              </div>
            </ItemContent>
          </Item>
          {/* The tour's first tip points here (D-66). */}
          <Item
            variant="card"
            render={
              <button
                type="button"
                onClick={() => navigate(onboardingPaths.brand)}
                aria-labelledby={part('work', 'title')}
                aria-describedby={part('work', 'body')}
              />
            }
            data-direction="work"
            data-guide="welcome-work"
          >
            <ItemMedia variant="icon">
              <BriefcaseIcon aria-hidden="true" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle id={part('work', 'title')}>{t('welcome.work.title')}</ItemTitle>
              <ItemDescription id={part('work', 'body')}>{t('welcome.work.body')}</ItemDescription>
            </ItemContent>
          </Item>
        </Grid>
      </Section>
      <IntroDialog
        open={intro}
        onStart={() => {
          setIntroduced(true)
          guide.start()
        }}
      />
    </Page>
  )
}
