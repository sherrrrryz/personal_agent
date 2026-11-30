import { Sonner } from '@/components/feedback'
import { ModuleSettingsPanelsContext } from '@/module'
import { GuideProvider } from '@/screens/onboarding/Guide'
import { Shell } from '@/shell'

import { settingsPanels } from './settings-panels'
import { useBrandPalette } from './use-brand-palette'

/**
 * The element of the root route: what surrounds every screen. The layout line
 * is the shell (`src/shell/`), which renders `main` and the route's screen —
 * inside sidebar, header and bottom row, or bare, as the route calls for.
 *
 * The toaster is mounted here, once, and stays the last element of the root —
 * after `main` and whatever the shell adds (the chat bar) — so that Tab reaches
 * an open toast after the page, never in the middle of it. `toast(…)` from
 * `@/components/feedback` raises one from any screen.
 *
 * Toasts appear at the top, in the middle: the bottom of the window is the
 * chat bar's row in every size class, and a toast there would cover the
 * composer she is about to type in and its send button (spec part 2 § Chat:
 * closing the in-place panel returns focus to the composer and raises one).
 *
 * The guided tour (`GuideProvider`, D-57) is held here, above every screen,
 * so it goes on from onboarding's 完成 onto the shell (D-60). It starts only
 * when the welcome closes, so never on re-entry or under a forced preview.
 *
 * The shop's colour (D-66) is put on `<html>` here, for every screen.
 */
export function RootLayout() {
  useBrandPalette()
  return (
    <ModuleSettingsPanelsContext value={settingsPanels}>
      <GuideProvider>
        <Shell />
        <Sonner position="top-center" />
      </GuideProvider>
    </ModuleSettingsPanelsContext>
  )
}
