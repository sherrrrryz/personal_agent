import { createContext, useContext } from 'react'

import { onboardingPaths } from './paths'

/**
 * One step of the guided tour (D-57): what she is to click, and what the
 * guide says to her there. The tour starts when she closes the welcome
 * (D-56) and leads her through every button; while it runs nothing else can
 * be clicked but 返回上一步 and the ⋯ button. When it ends she explores freely.
 */
export type GuideStep = {
  id: string
  /** The page the step happens on. */
  path: string
  /** What she is to click: a CSS selector. The screen marks the target with `data-guide` only once it is ready. */
  target: string
  /** What the guide says, from namespace `onboarding`. */
  say: GuideMessage
  /** Which side of the target the tip stands on. */
  side: 'top' | 'bottom' | 'left' | 'right'
}

// The first 发送 is explained; the three after it only say 点击继续.
type GuideMessage = 'guide.answer.1' | 'guide.continue' | 'guide.next' | 'guide.remove' | 'guide.add' | 'guide.confirm' | 'guide.finish'

const send = '[data-guide="send"] button[type="submit"]'

/**
 * The tour, in order. It is built a part at a time: so far, the interview
 * (step 1, D-57) and the module set (step 2, D-58) — 移除 on one row (refused:
 * the set cannot shrink), 添加功能 (a demo: its dialog adds nothing), then
 * 确认并生成, which leaves the page; and step 3 (D-59): 完成, which leaves
 * onboarding and ends the tour. 重命名 is not in it.
 */
export const guideSteps: GuideStep[] = [
  { id: 'answer-1', path: onboardingPaths.profession, target: send, say: 'guide.answer.1', side: 'top' },
  { id: 'answer-2', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'answer-3', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'answer-4', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'next', path: onboardingPaths.profession, target: '[data-guide="profession-next"] button', say: 'guide.next', side: 'right' },
  { id: 'remove', path: onboardingPaths.modules, target: '[data-guide="module-remove"]', say: 'guide.remove', side: 'top' },
  { id: 'add', path: onboardingPaths.modules, target: '[data-guide="module-add"]', say: 'guide.add', side: 'right' },
  { id: 'confirm', path: onboardingPaths.modules, target: '[data-guide="modules-confirm"]', say: 'guide.confirm', side: 'right' },
  // Step 3 (D-59): 完成, which leaves onboarding and ends the tour. The tip stands below, where it covers nothing.
  { id: 'finish', path: onboardingPaths.accounts, target: '[data-guide="accounts-finish"]', say: 'guide.finish', side: 'bottom' },
]

/**
 * Where 返回上一步 leads: a step of the tour, or `welcome` — back before the
 * first step, the welcome opens again.
 */
export type GuideRewindTo = GuideStep['id'] | 'welcome'

export type Guide = {
  /** The step she is on while the tour runs; null before it starts and after it ends. */
  step: GuideStep | null
  /** Starts the tour from its first step (the welcome has been closed). */
  start: () => void
  /** Back one step: the screen re-plays it. */
  back: () => void
  /**
   * The screen on show hands over how it puts itself back as it was when a
   * step began; 返回上一步 calls it. `null` when the screen leaves.
   */
  onRewind: (rewind: ((to: GuideRewindTo) => void) | null) => void
}

/** Marks what stays usable while the tour runs: 返回上一步 and the ⋯ button. */
export const guideFree = { 'data-guide-free': '' } as const

export const GuideContext = createContext<Guide | null>(null)

export function useGuide(): Guide {
  const guide = useContext(GuideContext)
  if (!guide) throw new Error('useGuide: rendered outside GuideProvider')
  return guide
}
