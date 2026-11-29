import { createContext, useContext } from 'react'

import { afterOnboarding, onboardingPaths } from './paths'

/**
 * One step of the guided tour (D-57): what she is to click, and what the
 * guide says to her there. The tour starts when she closes the welcome
 * (D-56) and leads her through every button; while it runs nothing else can
 * be clicked but 返回上一步 and the ⋯ button. When it ends she explores freely.
 *
 * On the shell (D-60) a step also names the regions that stay sharp; the rest
 * of the shell is blurred and inert. There only 继续 — or the step's target —
 * responds: no 返回上一步, no ⋯ button, no dialog.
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
  /**
   * `click` (the default): the step ends when she clicks the target.
   * `continue` (D-60): the target is only pointed at; the tip holds 继续, which ends the step.
   * `hold` (D-60): no tip, and the lock stays on — the tour pauses here until a later part goes on from it.
   */
  kind?: 'click' | 'continue' | 'hold'
  /** On the shell (D-60): the regions that stay sharp. Every other region of the shell is blurred and inert. */
  sharp?: GuideRegion[]
  /**
   * What stays usable under the step's lock (D-60 as amended 2026-11-29), as CSS selectors. `press`: a
   * press and its release go through, so a drag works there, but a click and a key are still stopped —
   * the workflow canvas pans, and no node opens. `use`: everything goes through, as on 继续.
   */
  open?: { press?: string; use?: string }
}

/** A part of the shell the tour can leave sharp or blur (D-60). */
export type GuideRegion = 'sidebar' | 'header' | 'main' | 'chat'

// The first 发送 is explained; the three after it only say 点击继续.
type GuideMessage =
  | 'guide.answer.1'
  | 'guide.continue'
  | 'guide.next'
  | 'guide.confirm'
  | 'guide.finish'
  | 'guide.shell.base'
  | 'guide.shell.shop'
  | 'guide.shell.chat'
  | 'guide.shell.notifications'
  | 'guide.shell.settings'

const send = '[data-guide="send"] button[type="submit"]'

/**
 * The tour, in order. It is built a part at a time: so far, the interview
 * (step 1, D-57) and the module set (step 2, D-58): one tip, on 确认并生成,
 * which leaves the page — 移除 and 添加功能 are not led to; they are free
 * under the lock and answer only when she tries them herself (`ModuleSet`
 * `demo`); 重命名 stays locked. Then step 3 (D-59): 完成, which leaves
 * onboarding. Then the main page, 通知 (D-60): the
 * sidebar's 基础, its 我的店, the chat bar, the page's content, each with 继续;
 * then 功能设置 in the header — and the tour holds there, the lock still on.
 */
export const guideSteps: GuideStep[] = [
  { id: 'answer-1', path: onboardingPaths.profession, target: send, say: 'guide.answer.1', side: 'top' },
  { id: 'answer-2', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'answer-3', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'answer-4', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'next', path: onboardingPaths.profession, target: '[data-guide="profession-next"] button', say: 'guide.next', side: 'right' },
  { id: 'confirm', path: onboardingPaths.modules, target: '[data-guide="modules-confirm"]', say: 'guide.confirm', side: 'right' },
  // Step 3 (D-59): 完成, which leaves onboarding for 通知. The tip stands below, where it covers nothing.
  { id: 'finish', path: onboardingPaths.accounts, target: '[data-guide="accounts-finish"]', say: 'guide.finish', side: 'bottom' },
  // The main page (D-60), on 通知: four tips with 继续, then 功能设置.
  { id: 'shell-base', path: afterOnboarding, kind: 'continue', target: '[data-guide="sidebar-base"]', say: 'guide.shell.base', side: 'right', sharp: ['sidebar'] },
  { id: 'shell-shop', path: afterOnboarding, kind: 'continue', target: '[data-guide="sidebar-shop"]', say: 'guide.shell.shop', side: 'right', sharp: ['sidebar'] },
  { id: 'shell-chat', path: afterOnboarding, kind: 'continue', target: '[data-guide="chat"]', say: 'guide.shell.chat', side: 'top', sharp: ['sidebar', 'chat'] },
  {
    id: 'shell-notifications',
    path: afterOnboarding,
    kind: 'continue',
    // The page's first block (概况): above it there is no room under the header for the words, below it the list goes on.
    target: '[data-module-frame="notifications"] [data-block-key]',
    say: 'guide.shell.notifications',
    side: 'bottom',
    sharp: ['main'],
  },
  { id: 'shell-settings', path: afterOnboarding, target: '[data-guide="module-settings"]', say: 'guide.shell.settings', side: 'bottom', sharp: ['header'] },
  // 功能设置's window is open. The tour pauses with the lock on, the whole shell blurred behind the window:
  // what she may do next is the owner's to say (D-60). The next part of the tour replaces this step.
  // Only the window's workflow canvas answers: a drag pans it, and its 放大 · 缩小 · 适应画面 zoom (D-60 as amended).
  {
    id: 'shell-hold',
    path: afterOnboarding,
    kind: 'hold',
    target: '',
    say: 'guide.continue',
    side: 'bottom',
    sharp: [],
    open: {
      press: '[data-slot="module-settings"] [data-slot="workflow-canvas-view"]',
      use: '[data-slot="module-settings"] [data-slot="workflow-canvas-zoom"]',
    },
  },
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

/**
 * Marks what stays usable while the tour runs: 返回上一步 and the ⋯ button; on
 * step 2 of a first run, 移除 and 添加功能 (D-58); on the shell, 继续 (D-60).
 */
export const guideFree = { 'data-guide-free': '' } as const

export const GuideContext = createContext<Guide | null>(null)

export function useGuide(): Guide {
  const guide = useContext(GuideContext)
  if (!guide) throw new Error('useGuide: rendered outside GuideProvider')
  return guide
}
