// Flow `settings-chat` (D-62): the chat bar stays in view and in use while 功能设置's window is
// open — the window stands above it, never over it; a send from the bar docks the chat at the inline
// end (D-68), the window then standing left of it, never under it; Escape folds the chat back to the
// bottom with the window still open; the bar's field starts one line high beside the send button and
// grows with what is typed, up to a cap, then scrolls. Run by `npm run matrix -- --flows
// settings-chat`, at 1440 and 1024.
import { test, type Page } from '@playwright/test'

import { bar, expect, open, shot, widths } from './support.ts'

const flow = 'settings-chat'
// Scene `e1`: on 通知 the bar offers this prompt, answered in place.
const prompt = '明天有哪些预约？帮我给顾客发确认。'

/** The window's box and the bar's floating panel's box, in the viewport. */
async function boxes(page: Page) {
  const window = await page.getByRole('dialog', { name: '功能设置' }).boundingBox()
  const panel = await bar(page).locator('[data-shell-panel]').boundingBox()
  if (!window || !panel) throw new Error('settings-chat: the window or the bar is not drawn')
  return { window, panel }
}

async function expectApart(page: Page, step: string) {
  // The kit's window moves with a short transition when the chat docks or folds (D-68): measure once it has settled.
  await expect(async () => apart(page, step)).toPass({ timeout: 2_000 })
}

async function apart(page: Page, step: string) {
  const { window, panel } = await boxes(page)
  const viewport = page.viewportSize()!
  if (await bar(page).getAttribute('data-docked') !== null) {
    // Docked (D-68): the window stands in the room left of the chat, which is as tall as the window.
    expect(window.x + window.width, `${step}: the window ends before the docked chat`).toBeLessThanOrEqual(panel.x)
    expect(window.x, `${step}: the window is inside the viewport`).toBeGreaterThanOrEqual(0)
    expect(panel.x + panel.width, `${step}: the chat is inside the viewport`).toBeLessThanOrEqual(viewport.width)
    return
  }
  expect(window.y + window.height, `${step}: the window ends above the chat bar`).toBeLessThanOrEqual(panel.y)
  expect(panel.y + panel.height, `${step}: the bar is inside the viewport`).toBeLessThanOrEqual(viewport.height)
}

for (const width of widths) {
  test(`settings-chat — w${width}: the chat bar beside 功能设置`, async ({ browser }) => {
    const { context, page } = await open(browser, width, '/m/notifications?scene=e1')
    try {
      const field = bar(page).getByRole('textbox', { name: '问 AI' })
      const send = bar(page).getByRole('button', { name: '发送' })
      // One row: the send button stands beside the text, not under it.
      const [fieldBox, sendBox] = [await field.boundingBox(), await send.boundingBox()]
      expect(sendBox!.x).toBeGreaterThan(fieldBox!.x + fieldBox!.width - 1)
      expect(sendBox!.y).toBeLessThan(fieldBox!.y + fieldBox!.height)
      const oneLine = fieldBox!.height

      await page.getByRole('button', { name: '功能设置' }).click()
      const settings = page.getByRole('dialog', { name: '功能设置' })
      await expect(settings).toBeVisible()
      await expect(bar(page).getByRole('region', { name: '与 AI 对话' })).toBeVisible()
      await expectApart(page, 'open')
      // What is drawn at the field's middle is the field: the scrim does not cover the bar.
      expect(await field.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === element
      })).toBe(true)
      await shot(page, flow, 'open')

      // A send from the bar docks the chat at the inline end (D-68); the window stays open, left of it.
      await bar(page).getByRole('button', { name: prompt }).click()
      const panel = bar(page).getByRole('group', { name: '关于：通知' })
      await expect(panel.getByRole('log', { name: '这段对话' })).toContainText('明天有 4 个预约')
      // Measured once the reply is whole: its table and proposal still grow the panel after the text (D-65).
      await expect(panel.locator('[data-author="ai"][data-status="done"]')).toHaveCount(1)
      await expect(settings).toBeVisible()
      await expect(bar(page)).toHaveAttribute('data-docked', 'true')
      await expectApart(page, 'answered')
      await shot(page, flow, 'answered')

      // Escape in the chat folds it back to the bottom (D-68), not the window; 继续对话 is offered.
      await field.focus()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(bar(page)).not.toHaveAttribute('data-docked')
      await expect(bar(page).getByRole('button', { name: '继续对话：通知' })).toBeVisible()
      await expect(settings).toBeVisible()
      await expectApart(page, 'folded')

      // The field grows with each line she types, then stops at its cap and scrolls.
      await field.fill('一')
      await field.press('Shift+Enter')
      await field.pressSequentially('二')
      const twoLines = (await field.boundingBox())!.height
      expect(twoLines).toBeGreaterThan(oneLine)
      await field.fill(Array.from({ length: 12 }, (_, line) => `第 ${line + 1} 行`).join('\n'))
      const capped = await field.evaluate((element) => ({ height: element.clientHeight, content: element.scrollHeight }))
      expect(capped.content).toBeGreaterThan(capped.height)
      await expectApart(page, 'grown')
      await shot(page, flow, 'grown')

      // Escape inside the window closes it; focus returns to 功能设置.
      await settings.getByRole('button', { name: '更新记录' }).focus()
      await page.keyboard.press('Escape')
      await expect(settings).toBeHidden()
      await expect(page.getByRole('button', { name: '功能设置' })).toBeFocused()
    } finally {
      await context.close()
    }
  })
}
