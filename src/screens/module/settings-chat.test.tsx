import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { Providers } from '@/app/Providers'
import { buildRoutes } from '@/app/router'
import { installFlowDom } from '@/components/workflow/test-support'
import { LOCALE_STORAGE_KEY } from '@/i18n'
import { createRuntime, RuntimeContext } from '@/runtime'

// D-62: the chat bar stays in view and in use while 功能设置's window is open
// (owner: "在功能设置页面，也需要支持用户与ai沟通，主页面上的聊天框要一直显示"). On the
// whole route table, so the shell, the real chat bar and the window are all there.

beforeEach(() => installFlowDom({ width: 200, height: 100 }))

// Scene `e1`: on 通知 the bar offers 明天有哪些预约, answered in place.
const prompt = '明天有哪些预约？帮我给顾客发确认。'

function open(address = '/m/notifications', scene = 'e1') {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN')
  const runtime = createRuntime({ delay: 0, storage: null, search: `?scene=${scene}` })
  render(
    <Providers>
      <RuntimeContext value={runtime}>
        <RouterProvider router={createMemoryRouter(buildRoutes(), { initialEntries: [address] })} />
      </RuntimeContext>
    </Providers>,
  )
}

async function openSettings() {
  await userEvent.click(await screen.findByRole('button', { name: '功能设置' }, { timeout: 5000 }))
  return screen.findByRole('dialog', { name: '功能设置' })
}

const bar = () => screen.getByRole('region', { name: '与 AI 对话' })
const row = () => document.querySelector<HTMLElement>('[data-shell-bar]')!

describe('the chat bar beside 功能设置 (D-62)', () => {
  it('stays in view and in use while the window is open; the rest of the shell is inert', async () => {
    open()
    const settings = await openSettings()
    expect(settings).toHaveAttribute('data-beside-chat-bar')
    // The bar is reachable: not inert, not hidden from assistive technology, its field enabled.
    expect(row().closest('[inert], [aria-hidden="true"]')).toBeNull()
    expect(row()).toHaveAttribute('data-beside-window')
    expect(within(bar()).getByRole('textbox', { name: '问 AI' })).toBeEnabled()
    // Everything else in the shell is out of use behind the window.
    expect(document.querySelector('main#main')).toHaveAttribute('inert')
    expect(document.querySelector('[data-shell-header]')).toHaveAttribute('inert')
    expect(document.querySelector('[data-slot="sidebar"]')!.closest('[inert]')).not.toBeNull()

    // Typing in the bar does not close the window.
    await userEvent.type(within(bar()).getByRole('textbox', { name: '问 AI' }), '你好')
    expect(screen.getByRole('dialog', { name: '功能设置' })).toBeInTheDocument()
  })

  it('answers a send from the bar in the bar’s panel, with the window still open', async () => {
    open()
    await openSettings()
    await userEvent.click(within(bar()).getByRole('button', { name: prompt }))
    const panel = await within(bar()).findByRole('group', { name: '关于：通知' }, { timeout: 5000 })
    const log = within(panel).getByRole('log', { name: '这段对话' })
    await waitFor(() => expect(log).toHaveTextContent('明天有 4 个预约'), { timeout: 5000 })
    expect(screen.getByRole('dialog', { name: '功能设置' })).toBeInTheDocument()
  })

  it('keeps Escape in the bar to the bar, and closes the window on Escape inside it', async () => {
    open()
    const settings = await openSettings()
    const field = within(bar()).getByRole('textbox', { name: '问 AI' })
    await userEvent.click(field)
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: '功能设置' })).toBeInTheDocument()

    within(settings).getAllByRole('button')[0].focus()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '功能设置' })).toBeNull())
    // The shell is in use again; the bar goes back to its own layer.
    expect(document.querySelector('main#main')).not.toHaveAttribute('inert')
    expect(row()).not.toHaveAttribute('data-beside-window')
  })

  it('moves Tab from the bar’s last control into the window', async () => {
    open()
    const settings = await openSettings()
    within(bar()).getByRole('button', { name: '发送' }).focus()
    await userEvent.tab()
    expect(settings).toContainElement(document.activeElement as HTMLElement)
    // And on through the window, as the kit hands its controls back to the Tab order.
    await userEvent.tab()
    expect(settings).toContainElement(document.activeElement as HTMLElement)
  })
})
