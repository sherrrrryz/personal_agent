// Flow `onboarding` (B-14, spec part 3 § Screens and flows): a first visit
// walks the three steps under the guided tour (D-57, D-58) — the scripted
// interview, the proposed modules (移除 refused, 添加功能 a demo that adds
// nothing, 确认并生成), the accounts (完成, D-59) — and lands on 通知,
// where the tour goes on over the shell (D-60): 基础, 我的店, the chat box and
// the page's content, each with 返回 and 继续, then 功能设置 — and holds there
// with the lock on, only the window's workflow canvas panning and zooming; after a reload `/` no longer shows onboarding and the tour is gone.
// The same walk in English and dark, with reduced motion. Step 3 on its own, outside
// the tour: 更多（12）three a row and a simulated connection. Run by
// `npm run matrix -- --flows onboarding`, at 1440.
import { mkdirSync } from 'node:fs'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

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

async function clean(page: Page, step: string): Promise<void> {
  await settle(page)
  expect((await checkCell(page, { axe: true })).failures.map((failure) => failure.message), step).toEqual([])
}

/** The regions of the shell the tour blurs (D-60), in a fixed order: which are blurred and inert. */
async function blurred(page: Page): Promise<string[]> {
  const regions = { sidebar: '[data-slot="sidebar-inner"]', header: '[data-shell-header]', main: 'main#main', chat: '[data-shell-bar]' }
  const out: string[] = []
  for (const [region, selector] of Object.entries(regions)) {
    const element = page.locator(selector).first()
    const marked = (await element.getAttribute('data-guide-blurred')) !== null
    const inert = await element.evaluate((node) => (node as HTMLElement).inert)
    const filter = await element.evaluate((node) => getComputedStyle(node).filter)
    expect(marked, `${region}: inert with the mark`).toBe(inert)
    expect(filter === 'none', `${region}: blurred with the mark`).toBe(!marked)
    if (marked) out.push(region)
  }
  return out
}

/**
 * The tour on the shell (D-60), from the moment 完成 lands on 通知: four tips with 继续, each with
 * the part it explains sharp and the rest blurred and inert; nothing but 继续 responds; then
 * 功能设置, which opens its window — and the tour holds there, the lock still on.
 */
async function shellTour(
  page: Page,
  words: { proceed: string; back: string; settings: string; close: string; zoomIn: string; zoomOut: string; fit: string },
  prefix: string,
): Promise<void> {
  await expect(page).toHaveURL(/\/m\/notifications$/)
  const steps: Array<[string, string[]]> = [
    ['shell-base', ['header', 'main', 'chat']],
    ['shell-shop', ['header', 'main', 'chat']],
    ['shell-chat', ['header', 'main']],
    ['shell-notifications', ['sidebar', 'header', 'chat']],
  ]
  for (const [id, blur] of steps) {
    const tip = page.locator(`[data-guide-tip="${id}"]`)
    await expect(tip).toBeVisible()
    const proceed = tip.getByRole('button', { name: words.proceed })
    // 继续 takes focus when its tip appears.
    await expect(proceed).toBeFocused()
    await expect.poll(() => blurred(page)).toEqual(blur)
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
      // No corner 返回上一步 on the shell: 返回 and 继续 in the tip are the only buttons that respond.
      await expect(page.locator('[data-guide-free] button')).toHaveCount(2)
      // 返回 (D-60) crosses back to 完成 on step 3, whose click leads on again.
      await tip.getByRole('button', { name: words.back, exact: true }).click()
      await expect(page).toHaveURL(/\/onboarding\/accounts$/)
      await expect(page.locator('[data-guide-tip="finish"]')).toBeVisible()
      await expect.poll(() => page.locator('[data-guide-blurred]').count()).toBe(0)
      await page.locator('[data-guide="accounts-finish"]').click()
      await expect(page).toHaveURL(/\/m\/notifications$/)
      await expect(proceed).toBeFocused()
    }
    if (id === 'shell-chat') {
      // 返回 plays 我的店 again, with its blur.
      await tip.getByRole('button', { name: words.back, exact: true }).click()
      await expect(page.locator('[data-guide-tip="shell-shop"]')).toBeVisible()
      await expect.poll(() => blurred(page)).toEqual(['header', 'main', 'chat'])
      await page.locator('[data-guide-tip="shell-shop"]').getByRole('button', { name: words.proceed }).click()
      await expect(tip).toBeVisible()
    }
    await proceed.click()
    await expect(tip).toBeHidden()
  }
  // 功能设置: the header sharp, the rest blurred; a click on it opens its window.
  await expect(page.locator('[data-guide-tip="shell-settings"]')).toBeVisible()
  await expect.poll(() => blurred(page)).toEqual(['sidebar', 'main', 'chat'])
  await expect(page.locator('[data-guide-tip="shell-settings"]').getByRole('button', { name: words.back, exact: true })).toBeVisible()
  await settle(page)
  await shot(page, `${prefix}-shell-settings`)
  await page.getByRole('button', { name: words.settings, exact: true }).click()
  const window = page.getByRole('dialog', { name: words.settings })
  await expect(window).toBeVisible()
  // The tour holds (D-60): no tip, the shell blurred behind the window, and the lock on — the window's own
  // close button and Escape do nothing until the owner says what comes next.
  await expect(page.locator('[data-guide-tip]')).toHaveCount(0)
  await expect.poll(() => blurred(page)).toEqual(['sidebar', 'header', 'main', 'chat'])
  await window.getByRole('button', { name: words.close }).click()
  await page.keyboard.press('Escape')
  await expect(window).toBeVisible()
  // Under the held lock the window's workflow canvas still pans and zooms (D-60 as amended, 2026-11-29) …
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
  await shot(page, `${prefix}-shell-hold`)
}

test('onboarding — w1440-100: the first run, from / to 通知, shown once', async ({ browser }) => {
  const { context, page } = await openCell(browser, { width: 1440 }, '/')
  try {
    // Step 1: `/` opens the interview.
    await expect(page).toHaveURL(/\/onboarding\/profession$/)
    // The welcome first (D-56): her role, the AI, the guided tour, no AI connected. 开始体验 closes it.
    const welcome = page.getByRole('dialog', { name: '欢迎体验 Personal Agent' })
    await expect(welcome).toBeVisible()
    await clean(page, 'welcome')
    await shot(page, '0-welcome')
    await welcome.getByRole('button', { name: '开始体验' }).click()
    await expect(welcome).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name: '先聊聊你的工作' })).toBeVisible()
    // The guided tour (D-57): its tip points at 发送 once the answer is written out; 返回上一步 beside ⋯.
    await expect(page.locator('[data-guide-tip="answer-1"]')).toBeVisible()
    await expect(page.getByRole('button', { name: '返回上一步' })).toBeVisible()
    await shot(page, '0-guide')
    await expect(page.getByText('第 1 步，共 3 步')).toBeVisible()
    await clean(page, 'step 1')
    // Each scripted answer types itself into the composer (D-48); she sends it.
    // The tip explains the first 发送; on the three after it, it says only 点击继续.
    for (const [index, answer] of answers.entries()) {
      await expect(page.getByRole('textbox', { name: '你的回答' })).toHaveValue(answer)
      const tip = page.locator(`[data-guide-tip="answer-${index + 1}"]`)
      if (index > 0) await expect(tip).toHaveText('点击继续')
      else await expect(tip).not.toHaveText('点击继续')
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
    await expect(page.locator('[data-module-note]')).toHaveText('这里只是一个小展示：你填写的内容不会添加新的功能。')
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

    // The shell opens on 通知, with her set in the sidebar.
    await expect(page).toHaveURL(/\/m\/notifications$/)
    for (const name of proposed) await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: '寄养' })).toHaveCount(0)
    await shot(page, '4-notifications')

    // The tour goes on over the shell (D-60).
    await shellTour(page, { proceed: '继续', back: '返回', settings: '功能设置', close: '关闭', zoomIn: '放大', zoomOut: '缩小', fit: '适应画面' }, '5')

    // Onboarding is shown once: after a reload `/` goes to 通知.
    await page.goto('/')
    await expect(page).toHaveURL(/\/m\/notifications$/)
    await page.reload()
    await expect(page).toHaveURL(/\/m\/notifications$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  } finally {
    await context.close()
  }
})

// At 1440: at 1024 the English 返回上一步 (Back a step) covers 发送 on step 1 — a defect of D-57's corner, listed, not this flow's.
test('onboarding — w1440-100-dark-en: the tour over the shell in English and dark, with reduced motion (D-60)', async ({ browser }) => {
  const { context, page } = await openCell(browser, { width: 1440, theme: 'dark', locale: 'en' }, '/', { reducedMotion: true })
  const tipThen = async (id: string, target: string) => {
    await expect(page.locator(`[data-guide-tip="${id}"]`)).toBeVisible()
    await page.locator(target).filter({ visible: true }).first().click()
  }
  try {
    const welcome = page.getByRole('dialog', { name: 'Welcome to Personal Agent' })
    await welcome.getByRole('button', { name: 'Start' }).click()
    await expect(welcome).toBeHidden()
    for (const id of ['answer-1', 'answer-2', 'answer-3', 'answer-4']) await tipThen(id, '[data-guide="send"] button[type="submit"]')
    await tipThen('next', '[data-guide="profession-next"] button')
    await tipThen('confirm', '[data-guide="modules-confirm"]')
    await tipThen('finish', '[data-guide="accounts-finish"]')
    await shellTour(page, { proceed: 'Continue', back: 'Back', settings: 'Feature settings', close: 'Close', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit to view' }, 'en-dark')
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
