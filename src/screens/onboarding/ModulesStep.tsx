import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { DataState, Skeleton } from '@/components/feedback'
import { Inline, Page, Stack } from '@/components/layout'
import { useT } from '@/i18n'
import { toast } from '@/components/feedback'
import { blockingAccount, useActions, useResource, useRuntime } from '@/runtime'

import { useGuide } from './guide-steps'
import { ModuleSet } from './ModuleSet'
import { onboardingPaths, settingsPaths, useReentry } from './paths'

/**
 * `onboarding.modules` — step 2 (D-30): the set the AI proposes, hers to
 * rename, trim and extend, then 确认并生成. In re-entry mode (D-36) confirming
 * applies the set and returns to `settings.profession`; step 3 follows only
 * when a module of the set draws on an account that is not connected.
 *
 * In a first run the set is the scripted one (D-58, `ModuleSet` `demo`):
 * 移除 is refused and 添加功能 adds nothing — both answer only when she tries
 * them; the guided tour (D-57) has one tip here, on 确认并生成, not while
 * 添加功能's dialog is open. Arriving by 返回上一步 (from step 3) closes that
 * dialog and the toasts, so the step plays as it began.
 * Re-entry from settings edits her real set, as before.
 */
export function ModulesStep() {
  const [attempt, setAttempt] = useState(0)
  return <ModulesStepBody key={attempt} onRetry={() => setAttempt((count) => count + 1)} />
}

function ModulesStepBody({ onRetry }: { onRetry: () => void }) {
  const t = useT('onboarding')
  const navigate = useNavigate()
  const actions = useActions()
  const runtime = useRuntime()
  const { reentry, to } = useReentry()
  const reasonId = useId()
  const answer = useResource({ kind: 'modules' })
  const [adding, setAdding] = useState(false)

  // The tour's 返回上一步 (D-57): the step on this page begins with no dialog and no toast open.
  const { onRewind } = useGuide()
  useEffect(() => {
    onRewind(() => {
      setAdding(false)
      toast.dismiss()
    })
    return () => onRewind(null)
  }, [onRewind])

  const loaded = answer.state === 'ready' || answer.state === 'long' || answer.state === 'empty'
  const modules = loaded ? answer.data.filter((module) => module.kind === 'profession') : []
  const blocked = !loaded || modules.length === 0

  function confirm() {
    actions.confirmModuleSet()
    if (!reentry) {
      navigate(onboardingPaths.accounts)
      return
    }
    const state = runtime.getState()
    const needsAccount = state.modules.some((module) => module.kind === 'profession' && blockingAccount(state, module.id))
    navigate(needsAccount ? to(onboardingPaths.accounts) : settingsPaths.profession)
  }

  return (
    <Page
      title={t('modules.title')}
      description={t('modules.description')}
      width="prose"
      actions={
        reentry ? (
          <Button variant="secondary" onClick={() => navigate(settingsPaths.profession)}>
            {t('action.cancel')}
          </Button>
        ) : undefined
      }
    >
      <DataState
        state={answer.state === 'loading' ? 'loading' : answer.state === 'error' ? 'error' : 'ready'}
        loadingLabel={t('modules.loading')}
        loading={
          <Stack gap="sm">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </Stack>
        }
        errorTitle={t('modules.error.title')}
        error={t('modules.error.body')}
        onRetry={onRetry}
      >
        <ModuleSet modules={modules} rows="card" demo={!reentry} adding={adding} onAddingChange={setAdding} />
      </DataState>
      <Stack gap="sm">
        {/* The primary action first in the page's order; 上一步 follows it. */}
        <Inline gap="sm">
          <Button
            disabled={blocked}
            focusableWhenDisabled
            aria-describedby={loaded && blocked ? reasonId : undefined}
            // The tour's one target on this page (D-58), once 添加功能's dialog is closed.
            data-guide={adding ? undefined : 'modules-confirm'}
            onClick={confirm}
          >
            {t('modules.confirm')}
          </Button>
          <Button variant="secondary" onClick={() => navigate(to(onboardingPaths.profession))}>
            {t('action.back')}
          </Button>
        </Inline>
        {loaded && blocked && (
          <p id={reasonId} className="text-sm text-muted-foreground">
            {t('modules.confirm.blocked')}
          </p>
        )}
      </Stack>
    </Page>
  )
}
