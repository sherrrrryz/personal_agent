// Flow `onboarding` (B-14, spec part 3 § Screens and flows): a first visit
// walks the five steps under the guided tour (D-57, D-58, D-66) — the welcome
// step (个人生活 disabled, 工作), the brand step (the demo upload, a colour
// that re-themes the app, the logo later at the head of the sidebar), the scripted
// interview, the proposed modules (移除 refused, 添加功能 a demo that adds
// nothing, 确认并生成), the accounts (完成, D-59) — and lands on 通知,
// where the tour goes on over the shell (D-60): 基础, 我的店, the chat box and
// the page's content, each with 继续 (返回上一步 at the header's end, D-71), then 功能设置; in its window (D-63)
// the workflow (its canvas panning and zooming under the lock), the conversation
// in the chat bar that groups 通知 by feature, version 2 built on the canvas, 关闭
// and the new 通知 page; then topics (D-64): the research typed into the bar and
// sent, opened 全屏, played in the dedicated chat, 话题 and the topic page's
// summary — 返回上一步 at the header's end at every step (D-71) — then 预约 and 预约确认 (D-65), whose 完成 ends the tour: the owner's words in a dialog, and once it
// closes every button answers (D-69); after a reload `/` no longer shows onboarding, and neither the tour nor the dialog comes back.
// The same walk in English and dark, with reduced motion. Step 3 on its own, outside
// the tour: 更多（12）three a row and a simulated connection. Run by
// `npm run matrix -- --flows onboarding`, at 1440.
import { mkdirSync } from 'node:fs'
import path from 'node:path'

import { expect, test, type Locator, type Page } from '@playwright/test'

import { checkCell, openCell, readPlan, settle } from '../matrix/harness.ts'

import { barePoint, canvasViewport, panAndZoom } from './support.ts'

const answers = [
  '我开了一家宠物美容店，我是店长，叫周岚。',
  '连我三个人：我和两位美容师小陈、阿杰。顾客先预约，我按美容师排时间；店里也卖香波、狗粮这些商品。',
  '每天晚上给第二天的顾客发预约确认，每周排一次班，库存低了要补货。',
  '品种、毛长、体型、主人，还有性格和每次来做了多久。预约记在日历里，和顾客用微信联系，收款用收款码。',
]
const proposed = ['预约', '顾客与宠物', '商品与库存', '排班']

async function shot(page: Page, name: string): Promise<void> {
  const plan = readPlan()
  if (!plan) return
  const file = path.join(plan.outDir, 'flows', `onboarding-${name}.png`)
  mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file })
}

/**
 * A tip into the docked chat stands above its target (D-68 amended, owner: "提示词挡住内容了，让他在按钮上方弹出"):
 * its box ends where the target begins, and it covers none of the text in `clear` (the field beside the target).
 */
async function standsAbove(tip: Locator, target: Locator, clear?: Locator): Promise<void> {
  await expect(tip).toHaveAttribute('data-side', 'top')
  const tipBox = (await tip.boundingBox())!
  const targetBox = (await target.boundingBox())!
  expect(tipBox.y + tipBox.height, 'the tip ends above its target').toBeLessThanOrEqual(targetBox.y + 1)
  if (clear) {
    // Where the field's text begins: its top plus its own padding (the button beside it is centred, so it starts lower).
    const textTop = await clear.evaluate((field) => field.getBoundingClientRect().top + parseFloat(getComputedStyle(field).paddingTop))
    expect(tipBox.y + tipBox.height, 'the tip covers none of the field’s text').toBeLessThanOrEqual(textTop)
  }
}

async function clean(page: Page, step: string): Promise<void> {
  await settle(page)
  expect((await checkCell(page, { axe: true })).failures.map((failure) => failure.message), step).toEqual([])
}

/**
 * Notes every tip of the tour as it is drawn, in the order they first appear — so a walk that reaches
 * the end without a step's tip fails `everyTip` (D-66 as amended 2026-11-30: the tip on 确认并生成 and
 * all after it went missing, and the walk alone did not say so).
 */
async function recordTips(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { __guideTips: seen })
    const note = () => {
      for (const tip of document.querySelectorAll<HTMLElement>('[data-guide-tip]')) {
        const id = tip.dataset.guideTip
        if (id && !seen.includes(id)) seen.push(id)
      }
    }
    note()
    new MutationObserver(note).observe(document.body, { childList: true, subtree: true })
  })
}

/** Every step of the tour (`guideSteps`, read from the running app) showed its tip, in the tour's order; a `hold` step shows none. */
async function everyTip(page: Page): Promise<void> {
  const { seen, steps } = await page.evaluate(async () => {
    const module = '/src/screens/onboarding/guide-steps.ts'
    const { guideSteps } = (await import(/* @vite-ignore */ module)) as { guideSteps: Array<{ id: string; kind?: string }> }
    return {
      seen: (window as unknown as { __guideTips: string[] }).__guideTips,
      steps: guideSteps.filter((step) => step.kind !== 'hold').map((step) => step.id),
    }
  })
  expect(seen).toEqual(steps)
}

/**
 * The regions of the shell the tour holds away (D-60), in a fixed order: which are inert. A region held
 * away is blurred only on the steps that blur (the first five; D-60 as amended 2026-11-30): `blurOn`.
 */
async function away(page: Page): Promise<string[]> {
  const regions = { sidebar: '[data-slot="sidebar-inner"]', header: '[data-shell-header]', main: 'main#main', chat: '[data-shell-bar]' }
  const out: string[] = []
  for (const [region, selector] of Object.entries(regions)) {
    const element = page.locator(selector).first()
    const held = (await element.getAttribute('data-guide-away')) !== null
    const marked = (await element.getAttribute('data-guide-blurred')) !== null
    const inert = await element.evaluate((node) => (node as HTMLElement).inert)
    const filter = await element.evaluate((node) => getComputedStyle(node).filter)
    expect(held, `${region}: inert with the mark`).toBe(inert)
    expect(!marked || held, `${region}: blurred only when held away`).toBe(true)
    expect(filter === 'none', `${region}: blurred with the mark`).toBe(!marked)
    if (held) out.push(region)
  }
  return out
}

/** Whether any region of the shell is blurred. */
async function blurOn(page: Page): Promise<boolean> {
  return (await page.locator('[data-guide-blurred]').count()) > 0
}

/**
 * The tour on the shell (D-60), from the moment 完成 lands on 通知: four tips with 继续, each with
 * the part it explains sharp and the rest blurred and inert (later steps hold the rest away unblurred); nothing but 继续 responds; then
 * 功能设置, which opens its window — and the tour holds there, the lock still on.
 */
async function shellTour(
  page: Page,
  words: ConversationWords & { close: string; zoomIn: string; zoomOut: string; fit: string },
  prefix: string,
): Promise<void> {
  await expect(page).toHaveURL(/\/m\/notifications$/)
  const steps: Array<[string, string[]]> = [
    ['shell-base', ['header', 'main', 'chat']],
    ['shell-shop', ['header', 'main', 'chat']],
    ['shell-chat', ['header', 'main']],
    ['shell-notifications', ['sidebar', 'header', 'chat']],
  ]
  for (const [id, held] of steps) {
    const tip = page.locator(`[data-guide-tip="${id}"]`)
    await expect(tip).toBeVisible()
    const proceed = tip.getByRole('button', { name: words.proceed })
    // 继续 takes focus when its tip appears.
    await expect(proceed).toBeFocused()
    await expect.poll(() => away(page)).toEqual(held)
    // The first steps show her the parts of the interface: what they are not about is blurred.
    expect(await blurOn(page)).toBe(true)
    await settle(page)
    await shot(page, `${prefix}-${id}`)
    // Where `main` is sharp the page is clean. Elsewhere it is inert, and so out of the accessibility tree
    // with its landmark and heading: on purpose, while the tour speaks of another part (D-60).
    if (id === 'shell-notifications') await clean(page, id)
    if (id === 'shell-base') {
      // The lock (D-60): a link in the sharp sidebar, a key, the chat box — nothing responds.
      await page.locator('[data-guide="sidebar-shop"] a').first().click({ force: true })
      await page.keyboard.press('Escape')
      await expect(page).toHaveURL(/\/m\/notifications$/)
      await expect(tip).toBeVisible()
      // 继续 in the tip and 返回上一步 at the header's end (D-71) are the only buttons that respond.
      await expect(page.locator('[data-guide-free] button')).toHaveCount(2)
      await expect(tip.getByRole('button')).toHaveCount(1)
      // 重新体验 waits until the tour is over (D-74).
      await expect(page.locator('[data-shell-start-over]')).toHaveCount(0)
      // 返回上一步 crosses back to 完成 on step 3, whose click leads on again.
      await page.locator('[data-shell-back]').getByRole('button', { name: words.back, exact: true }).click()
      await expect(page).toHaveURL(/\/onboarding\/accounts$/)
      await expect(page.locator('[data-guide-tip="finish"]')).toBeVisible()
      await expect.poll(() => page.locator('[data-guide-blurred]').count()).toBe(0)
      await page.locator('[data-guide="accounts-finish"]').click()
      await expect(page).toHaveURL(/\/m\/notifications$/)
      await expect(proceed).toBeFocused()
    }
    if (id === 'shell-chat') {
      // 返回上一步 plays 我的店 again, with its blur.
      await page.locator('[data-shell-back]').getByRole('button', { name: words.back, exact: true }).click()
      await expect(page.locator('[data-guide-tip="shell-shop"]')).toBeVisible()
      await expect.poll(() => away(page)).toEqual(['header', 'main', 'chat'])
      await page.locator('[data-guide-tip="shell-shop"]').getByRole('button', { name: words.proceed }).click()
      await expect(tip).toBeVisible()
    }
    await proceed.click()
    await expect(tip).toBeHidden()
  }
  // 功能设置: the header sharp, the rest blurred; a click on it opens its window.
  await expect(page.locator('[data-guide-tip="shell-settings"]')).toBeVisible()
  await expect.poll(() => away(page)).toEqual(['sidebar', 'main', 'chat'])
  expect(await blurOn(page)).toBe(true)
  await expect(page.locator('[data-shell-back]').getByRole('button', { name: words.back, exact: true })).toBeVisible()
  await settle(page)
  await shot(page, `${prefix}-shell-settings`)
  await page.getByRole('button', { name: words.settings, exact: true }).click()
  const window = page.getByRole('dialog', { name: words.settings })
  await expect(window).toBeVisible()
  // The tour goes on in the window (D-63): first what its workflow is — the shell held away behind it, unblurred,
  // the lock on: the window's own close button and Escape do nothing.
  const first = page.locator('[data-guide-tip="settings-workflow"]')
  await expect(first).toBeVisible()
  await expect(first.getByRole('button', { name: words.proceed })).toBeFocused()
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'main', 'chat'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  await window.getByRole('button', { name: words.close }).click()
  await page.keyboard.press('Escape')
  await expect(window).toBeVisible()
  // Under the lock the window's workflow canvas still pans and zooms (D-60 as amended, 2026-11-29) …
  await panAndZoom(page, window, words)
  // A drag let go outside the canvas ends there: the lock lets its release through, so the view stops following the pointer.
  const start = await barePoint(window)
  const header = (await window.getByRole('heading', { name: words.settings }).boundingBox())!
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(header.x, header.y, { steps: 6 })
  await page.mouse.up()
  const dropped = await canvasViewport(window)
  await page.mouse.move(header.x + 80, header.y + 80, { steps: 4 })
  expect(await canvasViewport(window), 'the drag ended where it was let go').toEqual(dropped)
  // … but a node still opens nothing: a press goes through to pan, its click is stopped.
  await window.getByRole('button', { name: words.fit, exact: true }).click()
  await settle(page)
  const url = page.url()
  await window.locator('.react-flow__node').first().click()
  await page.keyboard.press('Enter')
  await expect(window).toBeVisible()
  expect(page.url()).toBe(url)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await settle(page)
  await shot(page, `${prefix}-settings-workflow`)
  // 返回上一步 — over the window, outside what it makes inert (D-71) — shuts it: 功能设置 plays again.
  await page.locator('[data-shell-back]').getByRole('button', { name: words.back, exact: true }).click()
  await expect(window).toBeHidden()
  await expect(page.locator('[data-guide-tip="shell-settings"]')).toBeVisible()
  await page.getByRole('button', { name: words.settings, exact: true }).click()
  await expect(window).toBeVisible()
  await first.getByRole('button', { name: words.proceed }).click()
  await settingsConversation(page, words, prefix)
}

/** What the steps after 功能设置 say and show (D-63), in one language. */
type ConversationWords = {
  proceed: string
  /** The tour's end (D-69): 完成 on the last step, and the dialog it opens. */
  end: { done: string; title: string; close: string }
  back: string
  /** 重新体验 at the header's end once the tour is over (D-74). */
  startOver: string
  settings: string
  chip: string
  answers: [string, string]
  asks: [string, string]
  change: string
  accept: string
  building: string
  step: string
  groups: string[]
  /** The topics block (D-64). */
  research: { sentence: string; fullScreen: string; topic: string; tables: [string, string]; summary: string; continue: string }
  /** The 预约 block (D-65). */
  appointments: { chip: string; subject: string; sent: string; switch: string; create: string; waiting: string }
  /** The run asks for reduced motion: no confetti. */
  reducedMotion?: boolean
}

/**
 * The conversation in 功能设置 (D-63): the suggestion, two answers typed in for her with 发送, 接受 on
 * the change; the canvas builds version 2; 关闭; the new 通知 page, grouped; then the hold. 返回 from
 * each step plays the one before again, the conversation and the workflow as they were then.
 */
async function settingsConversation(page: Page, words: ConversationWords, prefix: string): Promise<void> {
  const window = page.getByRole('dialog', { name: words.settings })
  const tip = (id: string) => page.locator(`[data-guide-tip="${id}"]`)
  // 返回上一步 at the header's end (D-71), on the step whose tip is up.
  const back = async (id: string) => {
    await expect(tip(id)).toBeVisible()
    await page.locator('[data-shell-back]').getByRole('button', { name: words.back, exact: true }).click()
  }
  const bar = page.locator('[data-shell-bar]')
  const field = bar.getByRole('textbox')
  const panel = bar.locator('[data-chat-panel]')
  const send = bar.locator('button[type="submit"]')

  // The suggestion: the chat bar sharp, the rest blurred.
  await expect(tip('settings-suggest')).toBeVisible()
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'main'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  const chip = bar.locator('[data-suggestion="group-notices"]')
  await expect(chip).toHaveText(words.chip)
  await settle(page)
  await shot(page, `${prefix}-settings-suggest`)
  await chip.click()

  // The AI asks what "the same kind" means; her answer types itself in, and the tip points at 发送.
  await expect(tip('settings-send-1')).toBeVisible()
  await expect(field).toHaveValue(words.answers[0])
  await expect(panel).toContainText(words.asks[0])
  await settle(page)
  await standsAbove(tip('settings-send-1'), send, field)
  await shot(page, `${prefix}-settings-send-1`)
  // 返回: the suggestion again, nothing asked yet.
  await back('settings-send-1')
  await expect(tip('settings-suggest')).toBeVisible()
  await expect(panel).toHaveCount(0)
  await expect(field).toHaveValue('')
  await chip.click()
  await expect(tip('settings-send-1')).toBeVisible()
  await expect(field).toHaveValue(words.answers[0])
  await send.click()

  // How the groups are ordered, and where 待你确认 goes; her second answer.
  await expect(tip('settings-send-2')).toBeVisible()
  await expect(field).toHaveValue(words.answers[1])
  await expect(panel).toContainText(words.asks[1])
  await back('settings-send-2')
  await expect(tip('settings-send-1')).toBeVisible()
  await expect(field).toHaveValue(words.answers[0])
  await expect(panel).not.toContainText(words.asks[1])
  await send.click()
  await expect(tip('settings-send-2')).toBeVisible()
  await expect(field).toHaveValue(words.answers[1])
  await send.click()

  // The AI says what it will change and proposes it: 接受.
  await expect(tip('settings-accept')).toBeVisible()
  await expect(panel).toContainText(words.change)
  // 接受 is brought into view in the panel's conversation: what is at its middle is the button itself.
  const accept = panel.getByRole('button', { name: words.accept, exact: true })
  await expect
    .poll(() =>
      accept.evaluate((button) => {
        const box = button.getBoundingClientRect()
        return button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
      }),
    )
    .toBe(true)
  await settle(page)
  await shot(page, `${prefix}-settings-accept`)
  await panel.getByRole('button', { name: words.accept, exact: true }).click()

  // The canvas builds version 2, step by step, busy until it is done; then the tip.
  const view = window.locator('[data-slot="workflow-canvas-view"]')
  await expect(view).toHaveAttribute('aria-busy', 'true')
  await expect(window.locator('[data-slot="workflow-canvas-building"]')).toContainText(words.building)
  // The middle of the build: the new version drawn, the step it adds a grey block.
  await expect(window.locator('[data-slot="workflow-node-placeholder"]')).toBeVisible()
  await shot(page, `${prefix}-settings-building`)
  await expect(tip('settings-version')).toBeVisible()
  await expect(view).not.toHaveAttribute('aria-busy', 'true')
  // The task is done: confetti over everything, decorative, taking no clicks — then gone by itself. Under
  // reduced motion none at all.
  const confetti = page.locator('canvas[data-slot="celebration"]')
  if (words.reducedMotion) await expect(confetti).toHaveCount(0)
  else {
    await expect(confetti).toHaveAttribute('aria-hidden', 'true')
    await expect(confetti).toHaveCSS('pointer-events', 'none')
    await page.waitForTimeout(600)
    await shot(page, `${prefix}-settings-celebration`)
    await expect(confetti).toHaveCount(0, { timeout: 4000 })
  }
  const added = window.locator('.react-flow__node[data-id="group-by-module"]')
  await expect(added).toContainText(words.step)
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'main', 'chat'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  await settle(page)
  await shot(page, `${prefix}-settings-version`)
  // 返回: version 1 again, the proposal waiting for 接受.
  await back('settings-version')
  await expect(tip('settings-accept')).toBeVisible()
  await expect(added).toHaveCount(0)
  await panel.getByRole('button', { name: words.accept, exact: true }).click()
  await expect(tip('settings-version')).toBeVisible()
  await expect(added).toBeVisible()
  await tip('settings-version').getByRole('button', { name: words.proceed }).click()

  // 关闭 the window, and the new 通知 page.
  await expect(tip('settings-close')).toBeVisible()
  await window.locator('[data-slot="dialog-close"]').click()
  await expect(window).toBeHidden()
  const fresh = tip('notifications-new')
  await expect(fresh).toBeVisible()
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'chat'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  const groups = page.locator('main [data-block-key^="important-"]')
  await expect(groups).toHaveCount(words.groups.length)
  for (const [index, title] of words.groups.entries()) await expect(groups.nth(index).getByRole('heading').first()).toHaveText(title)
  await expect(page.locator('main [data-block-key="important"]')).toHaveCount(0)
  await clean(page, 'notifications-new')
  await shot(page, `${prefix}-notifications-new`)
  // 返回 opens the window again on 关闭.
  await back('notifications-new')
  await expect(window).toBeVisible()
  await expect(tip('settings-close')).toBeVisible()
  await window.locator('[data-slot="dialog-close"]').click()
  await fresh.getByRole('button', { name: words.proceed }).click()
  await topicsResearch(page, words, prefix)
}

/**
 * The topics block (D-64): the research types itself into the bar and is sent; its short answer is opened
 * 全屏; the research plays in the dedicated chat; 话题 opens its topic page, whose summary the last tip
 * explains; then the hold. 返回 from each step plays the one before again, across the three addresses.
 */
async function topicsResearch(page: Page, words: ConversationWords, prefix: string): Promise<void> {
  const tip = (id: string) => page.locator(`[data-guide-tip="${id}"]`)
  // 返回上一步 at the header's end (D-71), on the step whose tip is up.
  const back = async (id: string) => {
    await expect(tip(id)).toBeVisible()
    await page.locator('[data-shell-back]').getByRole('button', { name: words.back, exact: true }).click()
  }
  const bar = page.locator('[data-shell-bar]')
  const field = bar.getByRole('textbox')
  const panel = bar.locator('[data-chat-panel]')
  const send = bar.locator('button[type="submit"]')
  const fullScreen = panel.getByRole('button', { name: words.research.fullScreen, exact: true })
  const main = page.locator('main#main')
  const topicLink = main.getByRole('link', { name: words.research.topic })

  // 发送: the sentence typed in for her, the bar sharp, the panel closed.
  await expect(tip('topics-send')).toBeVisible()
  await expect(field).toHaveValue(words.research.sentence)
  await expect(panel).toHaveCount(0)
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'main'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  await settle(page)
  await shot(page, `${prefix}-topics-send`)
  // 返回: the new 通知 page again; on again.
  await back('topics-send')
  await expect(tip('notifications-new')).toBeVisible()
  await expect(field).toHaveValue('')
  await tip('notifications-new').getByRole('button', { name: words.proceed }).click()
  await expect(field).toHaveValue(words.research.sentence)
  await send.click()

  // 全屏, once the short answer is whole.
  await expect(tip('topics-full-screen')).toBeVisible()
  await expect(fullScreen).toBeVisible()
  await settle(page)
  await shot(page, `${prefix}-topics-full-screen`)
  await back('topics-full-screen')
  await expect(tip('topics-send')).toBeVisible()
  await expect(panel).toHaveCount(0)
  await expect(field).toHaveValue(words.research.sentence)
  await send.click()
  await expect(tip('topics-full-screen')).toBeVisible()
  await fullScreen.click()

  // The dedicated chat: the research plays, the page sharp and no tip; then 话题.
  await expect(page).toHaveURL(/\/chat\/[^/]+$/)
  const thread = page.url()
  await expect(main.locator('[data-phase="working"]')).toBeVisible()
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'chat'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  await expect(page.locator('[data-guide-tip]')).toHaveCount(0)
  await shot(page, `${prefix}-topics-researching`)
  await expect(tip('topics-topic')).toBeVisible({ timeout: 20_000 })
  for (const name of words.research.tables) await expect(main.getByRole('table', { name: new RegExp(`^${name}`) })).toBeVisible()
  await settle(page)
  await shot(page, `${prefix}-topics-topic`)
  // 返回: 通知 with the panel and 全屏, the research not begun; 全屏 plays it again.
  await back('topics-topic')
  await expect(page).toHaveURL(/\/m\/notifications$/)
  await expect(tip('topics-full-screen')).toBeVisible()
  await fullScreen.click()
  await expect(tip('topics-topic')).toBeVisible({ timeout: 20_000 })
  expect(page.url()).toBe(thread)
  await topicLink.click()

  // The topic page: the AI's summary, the way back into the conversation; the tip with 返回 and 继续 on
  // the sidebar's 话题, now current — nothing blurred (D-64 as amended 2026-11-29).
  await expect(page).toHaveURL(/\/topics\/shampoo-research$/)
  const summary = tip('topics-summary')
  await expect(summary).toBeVisible()
  // The block is done (D-64): confetti as the topic page comes in — none under reduced motion.
  const confetti = page.locator('canvas[data-slot="celebration"]')
  if (words.reducedMotion) await expect(confetti).toHaveCount(0)
  else {
    await expect(confetti).toHaveAttribute('aria-hidden', 'true')
    await page.waitForTimeout(600)
    await shot(page, `${prefix}-topics-celebration`)
    await expect(confetti).toHaveCount(0, { timeout: 4000 })
  }
  await expect(main).toContainText(words.research.summary)
  await expect(main.getByRole('link', { name: words.research.continue })).toBeVisible()
  await expect.poll(() => away(page)).toEqual([])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  const topicsEntry = page.locator('[data-guide="sidebar-base"] a[href="/topics"]')
  await expect(topicsEntry).toHaveAttribute('aria-current', 'page')
  // The tip stands to the right of the sidebar's 话题, level with it.
  const entryBox = (await topicsEntry.boundingBox())!
  const tipBox = (await summary.boundingBox())!
  expect(tipBox.x).toBeGreaterThanOrEqual(entryBox.x + entryBox.width - 1)
  expect(tipBox.y).toBeLessThan(entryBox.y + entryBox.height)
  expect(tipBox.y + tipBox.height).toBeGreaterThan(entryBox.y)
  await settle(page)
  await shot(page, `${prefix}-topics-summary`)
  await back('topics-summary')
  await expect(page).toHaveURL(thread)
  await expect(tip('topics-topic')).toBeVisible()
  await topicLink.click()
  await expect(summary).toBeVisible()
  await summary.getByRole('button', { name: words.proceed }).click()

  await appointmentsConfirmations(page, words, prefix)
}

/**
 * The 预约 block (D-65): 预约 in the sidebar, its page explained, the suggestion, 接受 on the drafted
 * emails, 设为长期 and 创建 once the AI has said what it sent, confetti and 预约确认's page; then 完成,
 * the tour's end (D-69). 返回 from the steps that change something plays the one before again.
 */
async function appointmentsConfirmations(page: Page, words: ConversationWords, prefix: string): Promise<void> {
  const tip = (id: string) => page.locator(`[data-guide-tip="${id}"]`)
  // 返回上一步 at the header's end (D-71), on the step whose tip is up.
  const back = async (id: string) => {
    await expect(tip(id)).toBeVisible()
    await page.locator('[data-shell-back]').getByRole('button', { name: words.back, exact: true }).click()
  }
  const main = page.getByRole('main')
  const bar = page.locator('[data-shell-bar]')
  const panel = bar.locator('[data-chat-panel]')

  // From the topic page: 预约 in the sidebar, the sidebar sharp.
  await expect(tip('appointments-nav')).toBeVisible()
  await expect.poll(() => away(page)).toEqual(['header', 'main', 'chat'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  await settle(page)
  await shot(page, `${prefix}-appointments-nav`)
  await page.locator('[data-guide="sidebar-shop"] a[href="/m/profession.appointments"]').click()

  // The page explained: the week by groomer, portraits, today tinted.
  await expect(page).toHaveURL(/\/m\/profession\.appointments$/)
  const explained = tip('appointments-page')
  await expect(explained).toBeVisible()
  await expect(main.locator('[data-today]').first()).toBeVisible()
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'chat'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  await clean(page, 'appointments-page')
  await shot(page, `${prefix}-appointments-page`)
  await explained.getByRole('button', { name: words.proceed }).click()

  // The suggestion; the AI drafts and waits for 接受.
  await expect(tip('appointments-suggest')).toBeVisible()
  const chip = bar.locator('[data-suggestion="tomorrow-confirmations"]')
  await expect(chip).toHaveText(words.appointments.chip)
  await settle(page)
  await shot(page, `${prefix}-appointments-suggest`)
  await chip.click()
  await expect(tip('appointments-accept')).toBeVisible({ timeout: 20_000 })
  await expect(panel).toContainText(words.appointments.subject)
  await settle(page)
  await shot(page, `${prefix}-appointments-accept`)
  // 返回: the suggestion again, nothing drafted.
  await back('appointments-accept')
  await expect(tip('appointments-suggest')).toBeVisible()
  await expect(panel).toHaveCount(0)
  await chip.click()
  await expect(tip('appointments-accept')).toBeVisible({ timeout: 20_000 })
  await panel.getByRole('button', { name: words.accept, exact: true }).click()

  // Sent: the AI says so, then 设为长期 and 创建.
  await expect(tip('appointments-persist')).toBeVisible({ timeout: 20_000 })
  await expect(panel).toContainText(words.appointments.sent)
  await settle(page)
  await standsAbove(tip('appointments-persist'), panel.getByRole('switch', { name: words.appointments.switch }))
  await shot(page, `${prefix}-appointments-persist`)
  await panel.getByRole('switch', { name: words.appointments.switch }).click()
  await expect(tip('appointments-create')).toBeVisible()
  await settle(page)
  await shot(page, `${prefix}-appointments-create`)
  // 返回: the switch shut again.
  await back('appointments-create')
  await expect(tip('appointments-persist')).toBeVisible()
  await expect(panel.getByRole('button', { name: words.appointments.create, exact: true })).toHaveCount(0)
  await panel.getByRole('switch', { name: words.appointments.switch }).click()
  await expect(tip('appointments-create')).toBeVisible()
  await panel.getByRole('button', { name: words.appointments.create, exact: true }).click()

  // 预约确认's page, not its workflow: confetti, the emails just sent, each 待确认.
  await expect(page).toHaveURL(/\/m\/profession\.appointments\.sub\.confirmations$/)
  const landed = tip('confirmations-page')
  await expect(landed).toBeVisible()
  const confetti = page.locator('canvas[data-slot="celebration"]')
  if (words.reducedMotion) await expect(confetti).toHaveCount(0)
  else {
    await expect(confetti).toHaveAttribute('aria-hidden', 'true')
    await page.waitForTimeout(600)
    await shot(page, `${prefix}-confirmations-celebration`)
    await expect(confetti).toHaveCount(0, { timeout: 4000 })
  }
  await expect(main.locator('[data-block-key="customers"]').getByText(words.appointments.waiting, { exact: true })).toHaveCount(4)
  await expect.poll(() => away(page)).toEqual(['sidebar', 'header', 'chat'])
  expect(await blurOn(page), 'no blur after the first steps').toBe(false)
  await clean(page, 'confirmations-page')
  await shot(page, `${prefix}-confirmations-page`)
  // 返回: 预约 with the confirmation open, nothing created; 创建 again.
  await back('confirmations-page')
  await expect(page).toHaveURL(/\/m\/profession\.appointments$/)
  await expect(tip('appointments-create')).toBeVisible()
  await panel.getByRole('button', { name: words.appointments.create, exact: true }).click()
  await expect(landed).toBeVisible()
  // The last step (D-69): 完成 in place of 继续.
  await expect(landed.getByRole('button', { name: words.proceed, exact: true })).toHaveCount(0)
  await landed.getByRole('button', { name: words.end.done, exact: true }).click()

  // The owner's words; under them the tour is over — no tip, nothing held away.
  const end = page.getByRole('dialog', { name: words.end.title })
  await expect(end).toBeVisible()
  await expect(page.locator('[data-guide-tip]')).toHaveCount(0)
  await expect.poll(() => away(page)).toEqual([])
  await settle(page)
  await shot(page, `${prefix}-tour-end`)
  await end.getByRole('button', { name: words.end.close, exact: true }).click()
  await expect(end).toBeHidden()
  // Focus on the page's heading: 完成, which opened it, is gone.
  await expect(main.locator('h1')).toBeFocused()
  // Where 返回上一步 stood, 重新体验 (D-74); never the two together.
  await expect(page.locator('[data-shell-back]')).toHaveCount(0)
  await expect(page.locator('[data-shell-start-over]').getByRole('button', { name: words.startOver, exact: true })).toBeVisible()

  // Free: the page's link leads where it says, and so does the sidebar.
  const url = page.url()
  await main.locator('[data-block-key="note"] a').first().click()
  await expect.poll(() => page.url()).not.toBe(url)
  await page.locator(`[data-guide="sidebar-shop"] a[href="/m/profession.appointments"]`).click()
  await expect(page).toHaveURL(/\/m\/profession\.appointments$/)
  await expect(page.locator('[data-guide-tip]')).toHaveCount(0)
  await settle(page)
  await shot(page, `${prefix}-free`)
}

test('onboarding — w1440-100: the first run, from / to 通知, shown once', async ({ browser }) => {
  // The whole first run, the conversation in 功能设置 and version 2 built twice (D-63).
  test.setTimeout(300_000)
  const { context, page } = await openCell(browser, { width: 1440 }, '/')
  try {
    // Step 1: `/` opens the welcome step (D-66).
    await expect(page).toHaveURL(/\/onboarding\/welcome$/)
    await recordTips(page)
    // The welcome dialog first (D-56): her role, the AI, the guided tour, no AI connected. 开始体验 closes it.
    const welcome = page.getByRole('dialog', { name: '欢迎体验 Personal Agent' })
    await expect(welcome).toBeVisible()
    await clean(page, 'welcome')
    await shot(page, '0-welcome')
    await welcome.getByRole('button', { name: '开始体验' }).click()
    await expect(welcome).toBeHidden()

    // The welcome step (D-66): 个人生活 is disabled and says why; the tour's first tip is on 工作.
    await expect(page.getByRole('heading', { level: 1, name: '你好，我是你的 AI 助手' })).toBeVisible()
    await expect(page.getByText('第 1 步，共 5 步')).toBeVisible()
    await expect(page.getByRole('button', { name: /^个人生活/ })).toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByText('原型只演示工作方向')).toBeVisible()
    await expect(page.locator('[data-guide-tip="welcome-work"]')).toBeVisible()
    await expect(page.getByRole('button', { name: '返回上一步' })).toBeVisible()
    await clean(page, 'welcome step')
    await shot(page, '0-welcome-step')
    // Playwright waits for an `aria-disabled` control to be enabled: force the click, which must do nothing.
    await page.getByRole('button', { name: /^个人生活/ }).click({ force: true })
    await expect(page).toHaveURL(/\/onboarding\/welcome$/)
    await page.getByRole('button', { name: /^工作/ }).click()

    // The brand step (D-66): the demo upload, then a colour that re-themes the page at once, then 下一步.
    await expect(page.getByRole('heading', { level: 1, name: '让它看起来像你的店' })).toBeVisible()
    await expect(page.getByText('第 2 步，共 5 步')).toBeVisible()
    await expect(page.locator('[data-guide-tip="brand-upload"]')).toBeVisible()
    await page.getByRole('button', { name: '选择文件' }).click()
    await expect(page.getByRole('img', { name: '店铺 logo' })).toBeVisible()
    await expect(page.locator('[data-guide-tip="brand-colour"]')).toBeVisible()
    const primary = () => page.getByRole('button', { name: '下一步' }).evaluate((button) => getComputedStyle(button).backgroundColor)
    const stock = await primary()
    // The colour's card: its radio is out of sight (D-66 as amended 2026-11-29).
    await page.locator('[data-guide="brand-colour"] label').filter({ hasText: '橙' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'orange')
    await expect.poll(primary).not.toBe(stock)
    await expect(page.locator('[data-guide-tip="brand-next"]')).toBeVisible()
    await clean(page, 'brand step')
    await shot(page, '0-brand-step')
    await page.getByRole('button', { name: '下一步' }).click()

    await expect(page.getByRole('heading', { level: 1, name: '先聊聊你的工作' })).toBeVisible()
    // The guided tour (D-57): its tip points at 发送 once the answer is written out; 返回上一步 beside ⋯.
    await expect(page.locator('[data-guide-tip="answer-1"]')).toBeVisible()
    await shot(page, '0-guide')
    await expect(page.getByText('第 3 步，共 5 步')).toBeVisible()
    await clean(page, 'step 1')
    // Each scripted answer types itself into the composer (D-48); she sends it.
    // The tip explains the first 发送; on the three after it, it says only 点「发送」.
    for (const [index, answer] of answers.entries()) {
      await expect(page.getByRole('textbox', { name: '你的回答' })).toHaveValue(answer)
      const tip = page.locator(`[data-guide-tip="answer-${index + 1}"]`)
      if (index > 0) await expect(tip).toHaveText('点「发送」')
      else await expect(tip).not.toHaveText('点「发送」')
      await page.getByRole('button', { name: '发送', exact: true }).click()
    }
    await expect(page.getByText('我建议从四个功能开始：预约、顾客与宠物、商品与库存、排班。')).toBeVisible()
    await shot(page, '1-profession')
    await page.getByRole('log', { name: '职业访谈' }).getByRole('button', { name: '下一步' }).click()

    // Step 2: the four proposed modules; the tour's one tip here is on 确认并生成 (D-58).
    await expect(page.getByRole('heading', { level: 1, name: '你的功能' })).toBeFocused()
    const rows = page.getByRole('list', { name: '职业功能' }).getByRole('listitem')
    await expect(rows).toHaveCount(4)
    for (const [index, name] of proposed.entries()) await expect(rows.nth(index)).toContainText(name)

    await expect(page.locator('[data-guide-tip="confirm"]')).toBeVisible()
    // Not led to, but free under the lock: 移除 is refused, and the toast says why; the row stays.
    await page.getByRole('button', { name: '移除「预约」' }).click()
    await expect(page.getByText('「预约」不能移除，移除会影响后续流程。')).toBeVisible()
    await expect(rows).toHaveCount(4)

    // 添加功能: a demonstration — a bubble beside the dialog says so, and saving adds nothing.
    await page.getByRole('button', { name: '添加功能' }).click()
    const add = page.getByRole('dialog', { name: '添加功能' })
    await expect(page.locator('[data-module-note]')).toHaveText('这只是演示，填写的内容不会真的添加功能。')
    await add.getByRole('textbox', { name: '名称' }).fill('寄养')
    await add.getByRole('textbox', { name: '它要做什么' }).fill('记录寄养的狗和天数。')
    await shot(page, '2-modules-add')
    await add.getByRole('button', { name: '保存' }).click()
    await expect(add).toBeHidden()
    await expect(rows).toHaveCount(4)

    // Then 确认并生成; it leads on to step 3.
    await expect(page.locator('[data-guide-tip="confirm"]')).toBeVisible()
    await clean(page, 'step 2')
    await shot(page, '2-modules')
    await page.getByRole('button', { name: '确认并生成' }).click()

    // Step 3 (D-59): five connected cards, three a row; twelve platforms under 更多; the tour's last tip on 完成.
    await expect(page.getByRole('heading', { level: 1, name: '连接账号' })).toBeFocused()
    const connected = page.getByRole('list', { name: '店里在用的工具' }).locator('[data-account]')
    await expect(connected).toHaveCount(5)
    const boxes = await connected.evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect()).map(({ top, height }) => ({ top, height })))
    expect(boxes.slice(0, 3).map((box) => box.top)).toEqual([boxes[0].top, boxes[0].top, boxes[0].top])
    expect(boxes.slice(0, 3).map((box) => box.height)).toEqual([boxes[0].height, boxes[0].height, boxes[0].height])
    expect(boxes[3].top).toBeGreaterThan(boxes[0].top)
    await expect(page.locator('[data-guide-tip="finish"]')).toBeVisible()
    await expect(page.getByRole('button', { name: '返回上一步' })).toBeVisible()
    // The lock: 更多 waits while the tour points at 完成.
    await page.getByRole('button', { name: '更多（12）' }).click()
    await expect(page.getByRole('list', { name: '更多（12）' })).toHaveCount(0)
    await clean(page, 'step 3')
    await shot(page, '3-accounts')
    await page.getByRole('button', { name: '完成' }).click()

    // The shell opens on 通知, with her set in the sidebar, her logo at its head and her colour (D-66).
    await expect(page).toHaveURL(/\/m\/notifications$/)
    await expect(page.locator('[data-shop-logo]')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'orange')
    for (const name of proposed) await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: '寄养' })).toHaveCount(0)
    await shot(page, '4-notifications')

    // The tour goes on over the shell (D-60).
    await shellTour(
      page,
      {
      proceed: '继续',
      end: { done: '完成', title: '引导结束', close: '自由体验' },
      back: '返回上一步',
      startOver: '重新体验',
      settings: '功能设置',
      close: '关闭',
      zoomIn: '放大',
      zoomOut: '缩小',
      fit: '适应画面',
      chip: '把同类型通知放在一起',
      answers: ['对，按功能分。', '就这样排，待我确认的单独放最上面。'],
      asks: ['你是想按它们来自的功能分组吗？', '几组之间怎么排？'],
      change: '修改「通知」的流程',
      accept: '接受',
      building: '正在生成新的流程…',
      step: '按功能分组',
      groups: ['预约（3）', '商品与库存（2）', '顾客与宠物（1）', '排班（1）', '邮件（1）'],
      research: {
        sentence: '帮我调研现在市场上最流行的低敏香波',
        fullScreen: '全屏',
        topic: '话题：低敏香波调研',
        tables: ['热门低敏香波对比', '给店里的建议'],
        summary: 'AI 建议补货时优先考虑「绒舒燕麦低敏香波」',
        continue: '继续对话',
      },
      appointments: {
        chip: '明天有哪些预约？帮我给顾客发确认。',
        subject: '主题：明天 10:00 雪球的洗护预约确认',
        sent: '已发送 4 封确认邮件',
        switch: '设为长期',
        create: '创建',
        waiting: '待确认',
      },
    },
      '5',
    )

    // Every step showed its tip, in order (D-66 as amended).
    await everyTip(page)

    // Onboarding is shown once: after a reload `/` goes to 通知.
    await page.goto('/')
    await expect(page).toHaveURL(/\/m\/notifications$/)
    await page.reload()
    await expect(page).toHaveURL(/\/m\/notifications$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    // Nor the tour, nor its end (D-69).
    await expect(page.locator('[data-guide-tip]')).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // 重新体验 (D-74), there after a reload too: the prototype from first use — the welcome and its dialog, the
    // shop's colour and logo gone, onboarding not done, and kept so across a reload; the tour starts again.
    await page.locator('[data-shell-start-over]').getByRole('button', { name: '重新体验', exact: true }).click()
    await expect(page).toHaveURL(/\/onboarding\/welcome$/)
    const again = page.getByRole('dialog', { name: '欢迎体验 Personal Agent' })
    await expect(again).toBeVisible()
    await expect(page.locator('html')).not.toHaveAttribute('data-brand', /.+/)
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((key) => /^pa\.(scene|onboarded|pins|brand|logo)$/.test(key)))).toEqual([])
    await shot(page, '6-start-over')
    await page.reload()
    await expect(page).toHaveURL(/\/onboarding\/welcome$/)
    await again.getByRole('button', { name: '开始体验' }).click()
    await expect(again).toBeHidden()
    await expect(page.locator('[data-guide-tip="welcome-work"]')).toBeVisible()
    await page.goto('/')
    await expect(page).toHaveURL(/\/onboarding\/welcome$/)
  } finally {
    await context.close()
  }
})

// At 1440. (At 1024 the English 返回上一步, Back a step, used to cover 发送 on step 1; since D-57's amendment of
// 2026-11-29 the bottom bar keeps the corner's width clear on both sides.)
test('onboarding — w1440-100-dark-en: the tour over the shell in English and dark, with reduced motion (D-60)', async ({ browser }) => {
  test.setTimeout(300_000)
  const { context, page } = await openCell(browser, { width: 1440, theme: 'dark', locale: 'en' }, '/', { reducedMotion: true })
  const tipThen = async (id: string, target: string) => {
    await expect(page.locator(`[data-guide-tip="${id}"]`)).toBeVisible()
    await page.locator(target).filter({ visible: true }).first().click()
  }
  try {
    // The cell prefers dark (system and a stored `pa.theme`); the interface is held light all the same (D-72).
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)dark(\s|$)/)
    await recordTips(page)
    const welcome = page.getByRole('dialog', { name: 'Welcome to Personal Agent' })
    await welcome.getByRole('button', { name: 'Start' }).click()
    await expect(welcome).toBeHidden()
    // The start (D-66): Work, the demo upload, a colour (blue, in dark), Next.
    await tipThen('welcome-work', '[data-guide="welcome-work"]')
    await tipThen('brand-upload', '[data-guide="brand-upload"]')
    await expect(page.locator('[data-guide-tip="brand-colour"]')).toBeVisible()
    // The colour's card: its radio is out of sight (D-66 as amended 2026-11-29).
    await page.locator('[data-guide="brand-colour"] label').filter({ hasText: 'Blue' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'blue')
    await shot(page, '0-brand-step-dark-en')
    await tipThen('brand-next', '[data-guide="brand-next"]')
    for (const id of ['answer-1', 'answer-2', 'answer-3', 'answer-4']) await tipThen(id, '[data-guide="send"] button[type="submit"]')
    await tipThen('next', '[data-guide="profession-next"] button')
    await tipThen('confirm', '[data-guide="modules-confirm"]')
    await tipThen('finish', '[data-guide="accounts-finish"]')
    await shellTour(
      page,
      {
      proceed: 'Continue',
      end: { done: 'Done', title: 'Tour complete', close: 'Explore freely' },
      back: 'Back a step',
      startOver: 'Start over',
      settings: 'Feature settings',
      close: 'Close',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      fit: 'Fit to view',
      chip: 'Put notifications of the same kind together',
      answers: ['Yes, by feature.', 'Order them like that, and keep what waits for me on its own at the top.'],
      asks: ['Do you want them grouped by the feature they come from?', 'How should the groups be ordered?'],
      change: 'Change the Notifications process',
      accept: 'Accept',
      building: 'Building the new process…',
      step: 'Group by feature',
      groups: ['Appointments (3)', 'Products and stock (2)', 'Clients and pets (1)', 'Shifts (1)', 'Mail (1)'],
      research: {
        sentence: 'Research the most popular hypoallergenic shampoos on the market right now',
        fullScreen: 'Full screen',
        topic: 'Topic: Hypoallergenic shampoo research',
        tables: ['Popular hypoallergenic shampoos compared', 'Suggestions for the shop'],
        summary: 'The AI suggests Rongshu Oat when restocking',
        continue: 'Continue this conversation',
      },
      appointments: {
        chip: 'What is booked for tomorrow? Send the customers a confirmation for me.',
        subject: 'Subject: Xueqiu’s grooming tomorrow at 10:00 — please confirm',
        sent: 'I have sent 4 confirmation emails',
        switch: 'Keep as a feature',
        create: 'Create',
        waiting: 'Awaiting reply',
      },
      reducedMotion: true,
    },
      'en-dark',
    )
    await everyTip(page)
    // Start over (D-74): in English still, from the welcome, the colour gone.
    await page.locator('[data-shell-start-over]').getByRole('button', { name: 'Start over', exact: true }).click()
    await expect(page).toHaveURL(/\/onboarding\/welcome$/)
    await expect(page.getByRole('dialog', { name: 'Welcome to Personal Agent' })).toBeVisible()
    await expect(page.locator('html')).not.toHaveAttribute('data-brand', /.+/)
  } finally {
    await context.close()
  }
})

// D-66 as amended 2026-11-30 (owner: "这一步的引导怎么没有来", "后面的引导都没了"): a reload in the middle of
// onboarding — hers, or the dev server's — ended the tour without a word. It now goes on, on the page she is on.
test('onboarding — w1440-100: a reload mid-tour picks the tour up on the page it is on', async ({ browser }) => {
  test.setTimeout(180_000)
  const { context, page } = await openCell(browser, { width: 1440 }, '/', { reducedMotion: true })
  const tip = (id: string) => page.locator(`[data-guide-tip="${id}"]`)
  const tipThen = async (id: string, target: string) => {
    await expect(tip(id)).toBeVisible()
    await page.locator(target).filter({ visible: true }).first().click()
  }
  try {
    await page.getByRole('dialog', { name: '欢迎体验 Personal Agent' }).getByRole('button', { name: '开始体验' }).click()
    await tipThen('welcome-work', '[data-guide="welcome-work"]')
    await tipThen('brand-upload', '[data-guide="brand-upload"]')
    // The brand step, the logo uploaded: after a reload it plays from 上传 again, the logo taken away.
    await expect(tip('brand-colour')).toBeVisible()
    await page.reload()
    await expect(tip('brand-upload')).toBeVisible()
    await expect(page.locator('[data-brand-logo]')).toHaveCount(0)
    await tipThen('brand-upload', '[data-guide="brand-upload"]')
    await expect(tip('brand-colour')).toBeVisible()
    // The colour's card: its radio is out of sight (D-66 as amended 2026-11-29).
    await page.locator('[data-guide="brand-colour"] label').filter({ hasText: '蓝' }).click()
    await tipThen('brand-next', '[data-guide="brand-next"]')
    // The interview, two answers in: it starts over, and the tour at its first answer.
    await tipThen('answer-1', '[data-guide="send"] button[type="submit"]')
    await tipThen('answer-2', '[data-guide="send"] button[type="submit"]')
    await expect(tip('answer-3')).toBeVisible()
    await page.reload()
    for (const id of ['answer-1', 'answer-2', 'answer-3', 'answer-4']) await tipThen(id, '[data-guide="send"] button[type="submit"]')
    await tipThen('next', '[data-guide="profession-next"] button')
    // 你的功能 — where the owner found no tip: after a reload the tip is on 确认并生成 again, and the tour goes on.
    await expect(tip('confirm')).toBeVisible()
    await page.reload()
    await tipThen('confirm', '[data-guide="modules-confirm"]')
    await tipThen('finish', '[data-guide="accounts-finish"]')
    await expect(page).toHaveURL(/\/m\/notifications$/)
    await expect(tip('shell-base')).toBeVisible()
    await shot(page, 'reload-resumed-shell')
  } finally {
    await context.close()
  }
})

test('onboarding — w1024-100: step 3 outside the tour, 更多（12）three a row and a simulated connection (D-59)', async ({ browser }) => {
  const { context, page } = await openCell(browser, { width: 1024 }, '/onboarding/accounts')
  try {
    await expect(page.getByRole('heading', { level: 1, name: '连接账号' })).toBeVisible()
    await page.getByRole('button', { name: '更多（12）' }).click()
    const more = page.getByRole('list', { name: '更多（12）' }).locator('[data-account]')
    await expect(more).toHaveCount(12)
    // Four rows of three at 1024 px, each row's cards side by side and as tall as each other.
    const boxes = await more.evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect()).map(({ top, height }) => ({ top, height })))
    for (let row = 0; row < 4; row += 1) {
      const cells = boxes.slice(row * 3, row * 3 + 3)
      expect(new Set(cells.map((box) => box.top)).size, `row ${row + 1}`).toBe(1)
      expect(new Set(cells.map((box) => box.height)).size, `row ${row + 1}`).toBe(1)
    }
    expect(boxes[3].top).toBeGreaterThan(boxes[0].top)
    await page.getByRole('button', { name: '连接「美团」' }).click()
    const connect = page.getByRole('dialog', { name: '连接「美团」' })
    await expect(connect).toContainText('原型：模拟授权')
    await connect.getByRole('button', { name: '模拟连接' }).click()
    await expect(page.locator('[data-account="meituan"]')).toContainText('已连接')
    await clean(page, 'step 3, connected')
  } finally {
    await context.close()
  }
})
