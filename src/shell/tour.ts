import { createContext, use } from 'react'

/**
 * What the guided tour asks of the shell's own parts while a step of it runs
 * on the shell (D-63). The tour (`src/screens/onboarding/Guide.tsx`) provides
 * it; the parts it drives read it — they cannot import the tour.
 */
export type ShellTour = {
  /**
   * 返回上一步 (D-57, D-71): one step of the tour back, which plays again — from the first step on the
   * shell, back to 完成 on onboarding's step 3. The shell draws it at the top end corner (`StepBack`),
   * clear of the lock, the blur and every window.
   */
  back: () => void
  /**
   * 功能设置's window, held open (`true`) or shut (`false`) by the step: a step
   * played again by 返回 finds the window as it was when the step began.
   * `undefined`: the window is hers to open and close.
   */
  settings?: boolean
  /** A chat script whose words the chat bar types into its field for her, as onboarding types her answers (D-48). */
  type?: string
  /**
   * Which conversation the chat holds for the step (D-64), docked at the inline end (D-68): a chat script's id — the
   * panel opens on the newest conversation that script answered, so a step played again by 返回 finds it
   * there, even on a screen she has come back to — or `null`, the panel closed, so what she sends next
   * starts a conversation of its own. `undefined`: the panel is hers.
   */
  chat?: string | null
  /**
   * The 设为长期 switch in the panel (D-65): `one-off`, its confirmation shut; `confirming`, open with the
   * name and the parent filled in — so a step played again by 返回 finds it as it was. `undefined`: hers.
   */
  persistence?: 'one-off' | 'confirming'
}

export const ShellTourContext = createContext<ShellTour | null>(null)

/** The step of the guided tour on the shell, as far as a part of the shell is concerned; `null` while none runs. */
export function useShellTour(): ShellTour | null {
  return use(ShellTourContext)
}

/**
 * Whether the guided tour is under way anywhere — on onboarding or on the shell (D-74). The tour
 * (`GuideProvider`) provides it. The shell's 重新体验 stands where 返回上一步 does and only while no tour
 * runs: between onboarding's 完成 and the first step on the shell `useShellTour` is briefly `null`, and
 * 重新体验 must not show in that moment.
 */
export const TourRunningContext = createContext(false)

/** Whether the guided tour is under way, on onboarding or on the shell. */
export function useTourRunning(): boolean {
  return use(TourRunningContext)
}
