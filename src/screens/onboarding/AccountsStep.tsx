import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { Inline, Page } from '@/components/layout'
import { useT } from '@/i18n'
import { useActions } from '@/runtime'

import { ConnectorList } from './ConnectorList'
import { useGuide } from './guide-steps'
import { afterOnboarding, onboardingPaths, settingsPaths, useReentry } from './paths'

/**
 * `onboarding.accounts` — step 3 (D-30): the accounts the confirmed modules
 * draw on, as cards three a row (D-59). Connecting is optional (稍后再连): 完成
 * is always there and opens the shell on 通知 — or, in re-entry mode, returns
 * to `settings.profession`. The guided tour leaves onboarding on 完成 (D-59) and
 * goes on over the shell (D-60), whose 返回 can lead back here.
 */
export function AccountsStep() {
  const t = useT('onboarding')
  const navigate = useNavigate()
  const actions = useActions()
  const { reentry, to } = useReentry()

  // The tour's 返回 from the shell's first step comes back here to 完成 (D-60): nothing on this
  // step needs putting back, but the guide waits for a rewinder from the page it returns to.
  const { onRewind } = useGuide()
  useEffect(() => {
    onRewind(() => {})
    return () => onRewind(null)
  }, [onRewind])

  function finish() {
    // Step 2 has confirmed the set already; this keeps a visit that began here from looping back.
    actions.confirmModuleSet()
    navigate(reentry ? settingsPaths.profession : afterOnboarding)
  }

  return (
    <Page title={t('accounts.title')} description={t('accounts.description')} width="wide">
      <ConnectorList variant="onboarding" />
      <Inline gap="sm">
        {/* The guided tour's last step points here (D-59). */}
        <Button onClick={finish} data-guide="accounts-finish">
          {t('accounts.finish')}
        </Button>
        <Button variant="secondary" onClick={() => navigate(to(onboardingPaths.modules))}>
          {t('action.back')}
        </Button>
      </Inline>
    </Page>
  )
}
