import { createContext, useContext } from 'react'

import { threadPath, topicPath } from '@/chat/paths'
import { blockKey, moduleId } from '@/fixtures/keys'
import { researchTopic } from '@/fixtures/research'
import { scriptId } from '@/fixtures/scripts'
import { conversationWithScript, type RuntimeState } from '@/runtime'
import { modulePath } from '@/shell'

import { afterOnboarding, onboardingPaths } from './paths'

/**
 * One step of the guided tour (D-57): what she is to click, and what the
 * guide says to her there. The tour starts when she closes the welcome
 * (D-56) and leads her through every button; while it runs nothing else can
 * be clicked but 返回上一步 and the ⋯ button. When it ends she explores freely.
 *
 * On the shell (D-60) a step also names the regions that stay sharp; the rest
 * of the shell is inert, and on the first five steps blurred (D-60 as amended
 * 2026-11-30). There only 继续 — or the step's target —
 * responds: no 返回上一步, no ⋯ button, no dialog.
 */
export type GuideStep = {
  id: string
  /**
   * The page the step happens on — or, for a page whose address the story makes (D-64: the dedicated
   * chat of the conversation the tour started), how to find it in the story as it stands.
   */
  path: string | ((state: RuntimeState) => string)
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
  /** On the shell (D-60): the regions that stay sharp. Every other region of the shell is inert — and blurred, where the step says `blur`. */
  sharp?: GuideRegion[]
  /**
   * On the shell (D-60 as amended 2026-11-30; owner: "只有头几步引导有模糊，后面用户理解了界面的各个内容后就不需要模糊非引导内容了"):
   * the regions the step does not keep sharp are blurred as well as locked. Only the first steps, which
   * show her the parts of the interface, blur; after them she knows the parts, and only the lock holds them.
   */
  blur?: boolean
  /**
   * What stays usable under the step's lock (D-60 as amended 2026-11-29; on onboarding too — the brand step's
   * colours on 下一步, D-66 as amended 2026-11-29), as CSS selectors. `press`: a
   * press and its release go through, so a drag works there, but a click and a key are still stopped —
   * the workflow canvas pans, and no node opens. `use`: everything goes through, as on 继续.
   */
  open?: { press?: string; use?: string }
  /**
   * On the shell (D-63): 功能设置's window held open (`true`) or shut (`false`) for the step, so a step
   * played again by 返回 finds it as it was. Unset: the window is hers (no step leaves it so yet).
   */
  settings?: boolean
  /** On the shell (D-63): a chat script whose words the chat bar types into its field for her, once the answer before has arrived. */
  type?: string
  /**
   * On the shell (D-64): the conversation the chat bar's in-place panel holds — a script's id (its newest
   * conversation), or `null`, the panel closed so the step's prompt starts one of its own (`ShellTour.chat`).
   */
  chat?: string | null
  /** On the shell (D-65): the 设为长期 switch in the bar's panel, its confirmation shut or open (`ShellTour.persistence`). */
  persistence?: 'one-off' | 'confirming'
  /**
   * The step comes right after a big task of the tour is done (D-63; owner: "这三个大任务每个大任务完成成功后都需要有一个撒花庆祝动效，就放在用户点击动作之后"):
   * when its tip first appears — what the click before it started has finished — confetti (`celebrate`).
   */
  celebrate?: boolean
}

/** Where a step happens, in the story as it stands. */
export function stepPath(step: GuideStep, state: RuntimeState): string {
  return typeof step.path === 'string' ? step.path : step.path(state)
}

/** A part of the shell the tour can leave sharp or blur (D-60). */
export type GuideRegion = 'sidebar' | 'header' | 'main' | 'chat'

// The first 发送 is explained; the three after it only say 点「发送」.
type GuideMessage =
  | 'guide.welcome.work'
  | 'guide.brand.upload'
  | 'guide.brand.colour'
  | 'guide.brand.next'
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
  | 'guide.settings.workflow'
  | 'guide.settings.suggest'
  | 'guide.settings.send'
  | 'guide.settings.accept'
  | 'guide.settings.version'
  | 'guide.settings.close'
  | 'guide.notifications.new'
  | 'guide.topics.send'
  | 'guide.topics.fullScreen'
  | 'guide.topics.topic'
  | 'guide.topics.summary'
  | 'guide.appointments.nav'
  | 'guide.appointments.page'
  | 'guide.appointments.suggest'
  | 'guide.appointments.accept'
  | 'guide.appointments.persist'
  | 'guide.appointments.create'
  | 'guide.confirmations.page'

const send = '[data-guide="send"] button[type="submit"]'
// The dedicated chat of the research the tour starts (D-64); before it exists, the page the tour asked from.
const researchThread = (state: RuntimeState) => {
  const conversation = conversationWithScript(state, scriptId.research)
  return conversation ? threadPath(conversation.id) : afterOnboarding
}
// 功能设置's window (D-52) and its workflow canvas.
const settingsCanvas = '[data-slot="module-settings"] [data-slot="workflow-canvas-view"]'
const canvasOpen = { press: settingsCanvas, use: '[data-slot="module-settings"] [data-slot="workflow-canvas-zoom"]' }
// 预约 and the 预约确认 it grows (D-65).
const appointmentsPage = modulePath(moduleId.appointments)
const confirmationsPage = modulePath(moduleId.confirmations)
// The persistence switch in the bar's panel, once the reply on show is whole.
const persistence = '[data-shell-bar] [data-chat-panel][data-settled] [data-slot="persistence-switch"]'
// The chat bar's 发送, once her words have typed themselves in (D-63).
const barSend = '[data-shell-bar] [data-guide-typed] button[type="submit"]'

/**
 * The tour, in order. It is built a part at a time: so far, the welcome
 * step's 工作 and the brand step (D-66), the interview (D-57) and the module set (step 2, D-58): one tip, on 确认并生成,
 * which leaves the page — 移除 and 添加功能 are not led to; they are free
 * under the lock and answer only when she tries them herself (`ModuleSet`
 * `demo`); 重命名 stays locked. Then step 3 (D-59): 完成, which leaves
 * onboarding. Then the main page, 通知 (D-60): the
 * sidebar's 基础, its 我的店, the chat bar, the page's content, each with 继续;
 * then 功能设置 in the header. In its window (D-63): the workflow, then a
 * conversation in the chat bar that changes it — the suggestion, two answers
 * with 发送, 接受 — the new version on the canvas, 关闭, and the new 通知 page.
 * Then topics (D-64): a research typed into the bar and sent, its answer
 * opened 全屏, the research played in the dedicated chat, its 话题 link, and
 * the topic page's summary. Then 预约 (D-65): its page explained, the
 * suggestion that asks for tomorrow's confirmations, 接受 on the drafted
 * emails, 设为长期 and 创建 once the AI has said what it sent, and the new
 * 预约确认 page; there the tour holds, the lock still on.
 */
export const guideSteps: GuideStep[] = [
  // The start (D-66): 工作 on the welcome step, then the brand step — 上传, a colour (any of them), 下一步.
  { id: 'welcome-work', path: onboardingPaths.welcome, target: '[data-guide="welcome-work"]', say: 'guide.welcome.work', side: 'bottom' },
  { id: 'brand-upload', path: onboardingPaths.brand, target: '[data-guide="brand-upload"]', say: 'guide.brand.upload', side: 'bottom' },
  { id: 'brand-colour', path: onboardingPaths.brand, target: '[data-guide="brand-colour"] [role="radiogroup"]', say: 'guide.brand.colour', side: 'bottom' },
  // Once she has a colour, every colour stays hers to try while the tip waits on 下一步 (D-66 as amended 2026-11-29; owner:
  // "点击一个颜色之后，其他颜色不能点了……这里让颜色选项还是可以点"): a pick re-themes the app and the preview, and the tour stays.
  {
    id: 'brand-next',
    path: onboardingPaths.brand,
    target: '[data-guide="brand-next"]',
    say: 'guide.brand.next',
    side: 'right',
    open: { use: '[data-guide="brand-colour"] [role="radiogroup"]' },
  },
  { id: 'answer-1', path: onboardingPaths.profession, target: send, say: 'guide.answer.1', side: 'top' },
  { id: 'answer-2', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'answer-3', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'answer-4', path: onboardingPaths.profession, target: send, say: 'guide.continue', side: 'top' },
  { id: 'next', path: onboardingPaths.profession, target: '[data-guide="profession-next"] button', say: 'guide.next', side: 'right' },
  { id: 'confirm', path: onboardingPaths.modules, target: '[data-guide="modules-confirm"]', say: 'guide.confirm', side: 'right' },
  // Step 3 (D-59): 完成, which leaves onboarding for 通知. The tip stands below, where it covers nothing.
  { id: 'finish', path: onboardingPaths.accounts, target: '[data-guide="accounts-finish"]', say: 'guide.finish', side: 'bottom' },
  // The main page (D-60), on 通知: four tips with 继续, then 功能设置. These five show her the parts of the
  // interface, so what they are not about is blurred; no step after them blurs (D-60 as amended 2026-11-30).
  { id: 'shell-base', path: afterOnboarding, kind: 'continue', blur: true, target: '[data-guide="sidebar-base"]', say: 'guide.shell.base', side: 'right', sharp: ['sidebar'] },
  { id: 'shell-shop', path: afterOnboarding, kind: 'continue', blur: true, target: '[data-guide="sidebar-shop"]', say: 'guide.shell.shop', side: 'right', sharp: ['sidebar'] },
  { id: 'shell-chat', path: afterOnboarding, kind: 'continue', blur: true, target: '[data-guide="chat"]', say: 'guide.shell.chat', side: 'top', sharp: ['sidebar', 'chat'] },
  {
    id: 'shell-notifications',
    path: afterOnboarding,
    kind: 'continue',
    // The page's first block (概况): above it there is no room under the header for the words, below it the list goes on.
    target: '[data-module-frame="notifications"] [data-block-key]',
    say: 'guide.shell.notifications',
    side: 'bottom',
    sharp: ['main'],
    blur: true,
  },
  { id: 'shell-settings', path: afterOnboarding, target: '[data-guide="module-settings"]', say: 'guide.shell.settings', side: 'bottom', sharp: ['header'], settings: false, blur: true },
  // 功能设置's window is open (D-63): what its workflow is, and that she changes it by talking to the AI.
  // The whole shell is locked behind the window, not blurred; its canvas pans by drag and zooms (D-60 as amended).
  { id: 'settings-workflow', path: afterOnboarding, kind: 'continue', target: settingsCanvas, say: 'guide.settings.workflow', side: 'top', sharp: [], open: canvasOpen, settings: true },
  // The chat bar is sharp from here to 接受: the suggestion, then her two answers, typed in for her, each with 发送.
  // The suggestion is in the bar at the bottom; what it sends docks the chat at the inline end (D-68). Tips
  // into the dock stand where they cover nothing she must read (D-68 amended, owner: "提示词挡住内容了，让他在
  // 按钮上方弹出"): 发送 and 设为长期 from above — on their left lie the field's text and the switch's words —
  // 接受, 创建 and 全屏 from the left, over the page — above them lie the proposal, the form and the window's top.
  {
    id: 'settings-suggest',
    path: afterOnboarding,
    target: `[data-shell-bar] [data-suggestion="${scriptId.groupNotices}"]`,
    say: 'guide.settings.suggest',
    side: 'top',
    sharp: ['chat'],
    settings: true,
  },
  { id: 'settings-send-1', path: afterOnboarding, chat: scriptId.groupNotices, target: barSend, say: 'guide.settings.send', side: 'top', sharp: ['chat'], settings: true, type: scriptId.groupNoticesByModule },
  { id: 'settings-send-2', path: afterOnboarding, chat: scriptId.groupNotices, target: barSend, say: 'guide.settings.send', side: 'top', sharp: ['chat'], settings: true, type: scriptId.groupNoticesOrder },
  // 接受 on the change the AI proposes, in the bar's panel: the canvas then builds version 2 (D-63).
  {
    id: 'settings-accept',
    path: afterOnboarding,
    chat: scriptId.groupNotices,
    target: '[data-shell-bar] [data-chat-panel] [data-part="group"][data-state="pending"] button',
    say: 'guide.settings.accept',
    side: 'left',
    sharp: ['chat'],
    settings: true,
  },
  // Once the canvas has built it (the view is busy until then): the new version. The docked chat stays
  // beside the window (D-68): the window has the room left of it, so nothing is folded away.
  {
    id: 'settings-version',
    path: afterOnboarding,
    chat: scriptId.groupNotices,
    kind: 'continue',
    target: settingsCanvas,
    say: 'guide.settings.version',
    side: 'top',
    sharp: [],
    open: canvasOpen,
    settings: true,
    // 接受 completed the task: once version 2 stands on the canvas, confetti.
    celebrate: true,
  },
  { id: 'settings-close', path: afterOnboarding, chat: scriptId.groupNotices, target: '[data-beside-chat-bar] [data-slot="dialog-close"]', say: 'guide.settings.close', side: 'left', sharp: [], settings: true },
  // The new 通知 page, grouped: the tip on its first group says how it differs from the old one.
  {
    id: 'notifications-new',
    path: afterOnboarding,
    chat: scriptId.groupNotices,
    kind: 'continue',
    target: '[data-module-frame="notifications"] [data-block-key^="important-"]',
    say: 'guide.notifications.new',
    side: 'bottom',
    sharp: ['main'],
    settings: false,
  },
  // Topics (D-64): a research the AI does for her, read full screen, filed under a topic. The bar types the
  // ask into its field — the panel closed, so it starts a conversation of its own — and she sends it.
  { id: 'topics-send', path: afterOnboarding, target: barSend, say: 'guide.topics.send', side: 'top', sharp: ['chat'], settings: false, chat: null, type: scriptId.research },
  // The short answer is whole: 全屏 opens the conversation in its dedicated chat, where the research plays.
  {
    id: 'topics-full-screen',
    path: afterOnboarding,
    target: '[data-shell-bar] [data-chat-panel][data-settled] [data-chat-full-screen]',
    say: 'guide.topics.fullScreen',
    side: 'left',
    sharp: ['chat'],
    settings: false,
    chat: scriptId.research,
  },
  // The research plays with no tip; the topic link is marked only once it is complete (`ThreadPage`).
  { id: 'topics-topic', path: researchThread, target: '[data-guide="thread-topic"]', say: 'guide.topics.topic', side: 'bottom', sharp: ['main'] },
  // The topic page (D-64 as amended 2026-11-29): the sidebar has moved to 话题, the AI's summary of what she
  // has talked about here, and the way back to the conversation. Nothing is blurred, so she sees the whole page.
  {
    id: 'topics-summary',
    path: topicPath(researchTopic.id),
    kind: 'continue',
    // 话题 completed the research block (D-64): confetti as its topic page comes in.
    celebrate: true,
    // The sidebar's 话题, current now — pointed at only once the page shows its summary.
    target: 'body:has([data-guide="topic-summary"]) [data-guide="sidebar-base"] a[href="/topics"]',
    say: 'guide.topics.summary',
    side: 'right',
    sharp: ['sidebar', 'header', 'main', 'chat'],
  },
  // 预约 (D-65): from the topic page to 预约 in the sidebar's 我的店.
  {
    id: 'appointments-nav',
    path: topicPath(researchTopic.id),
    target: `[data-guide="sidebar-shop"] a[href="${appointmentsPage}"]`,
    say: 'guide.appointments.nav',
    side: 'right',
    sharp: ['sidebar'],
  },
  // What the page is: the week by groomer, each dog's portrait, today tinted (D-65 (1)–(3)).
  {
    id: 'appointments-page',
    path: appointmentsPage,
    kind: 'continue',
    target: `[data-module-frame="${moduleId.appointments}"] [data-block-key="${blockKey.appointments.schedule}"]`,
    say: 'guide.appointments.page',
    side: 'top',
    sharp: ['main'],
  },
  // The suggestion starts a conversation of its own (the panel closed): the AI drafts, sends nothing yet.
  {
    id: 'appointments-suggest',
    path: appointmentsPage,
    target: `[data-shell-bar] [data-suggestion="${scriptId.confirmations}"]`,
    say: 'guide.appointments.suggest',
    side: 'top',
    sharp: ['chat'],
    chat: null,
  },
  // Sending cannot be taken back: only 接受 on the drafted emails sends them.
  {
    id: 'appointments-accept',
    path: appointmentsPage,
    chat: scriptId.confirmations,
    target: '[data-shell-bar] [data-chat-panel] [data-part="send"][data-state="pending"] button',
    say: 'guide.appointments.accept',
    side: 'left',
    sharp: ['chat'],
  },
  // Once the AI has said what it sent (the panel settled again): 设为长期, then 创建 in its confirmation.
  {
    id: 'appointments-persist',
    path: appointmentsPage,
    chat: scriptId.confirmations,
    target: `${persistence}[data-state="one-off"] [role="switch"]`,
    say: 'guide.appointments.persist',
    // Above (D-68 amended): on its left the tip would cover the switch's own title and description.
    side: 'top',
    sharp: ['chat'],
    persistence: 'one-off',
  },
  {
    id: 'appointments-create',
    path: appointmentsPage,
    chat: scriptId.confirmations,
    target: `${persistence}[data-state="confirming"] button[type="submit"]`,
    say: 'guide.appointments.create',
    side: 'left',
    sharp: ['chat'],
    persistence: 'confirming',
  },
  // 创建 lands on 预约确认's page (D-65 (7)): confetti, and what the new feature holds.
  {
    id: 'confirmations-page',
    path: confirmationsPage,
    kind: 'continue',
    celebrate: true,
    target: `[data-module-frame="${moduleId.confirmations}"] [data-block-key="customers"]`,
    say: 'guide.confirmations.page',
    side: 'bottom',
    sharp: ['main'],
  },
  // The tour pauses with the lock on, 预约确认 in view: what she may do next is the owner's to say
  // (D-60, D-63, D-64, D-65). The next part of the tour replaces this step.
  { id: 'confirmations-hold', path: confirmationsPage, kind: 'hold', target: '', say: 'guide.continue', side: 'bottom', sharp: ['main'] },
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
