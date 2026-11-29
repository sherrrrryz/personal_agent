import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { Providers } from '@/app/Providers'
import { buildRoutes } from '@/app/router'
import { installFlowDom } from '@/components/workflow/test-support'
import { LOCALE_STORAGE_KEY } from '@/i18n'
import { createRuntime, RuntimeContext } from '@/runtime'

// D-61: 功能设置's window, trimmed on the owner's word — no 整页打开, 历史 in
// its place, no 版本 n（当前）, the canvas's hint read but not drawn, and the
// table's name not drawn again around the table. On the whole route table, so
// the window holds the real 流程 and 资料.

beforeEach(() => installFlowDom({ width: 200, height: 100 }))

function open(address: string, scene = 's2') {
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

const part = (settings: HTMLElement, id: 'workflow' | 'memory') => settings.querySelector<HTMLElement>(`[data-settings-part="${id}"]`)!

describe('功能设置, trimmed (D-61)', () => {
  it('puts 历史 where 整页打开 stood, says no 版本 1（当前）, and keeps the hint for assistive technology only', async () => {
    open('/m/notifications')
    const settings = await openSettings()
    const workflow = part(settings, 'workflow')
    await within(workflow).findByRole('region', { name: '流程画布' }, { timeout: 5000 })

    expect(within(settings).queryByRole('link', { name: /整页打开/ })).toBeNull()
    const actions = workflow.querySelector<HTMLElement>('[data-slot="module-settings-actions"]')!
    expect(within(actions).getByRole('button', { name: '历史' })).toBeInTheDocument()
    expect(within(workflow).getAllByRole('button', { name: '历史' })).toHaveLength(1)

    expect(within(workflow).queryByText('版本 1（当前）')).toBeNull()
    const hint = workflow.querySelector<HTMLElement>('[data-slot="workflow-hint"]')!
    expect(hint).toHaveTextContent('用 Tab 在步骤间移动，回车查看和调整。步骤列表以列表形式展示同样的步骤。')
    expect(hint).toHaveClass('sr-only')

    // 历史 opens its sheet from there.
    await userEvent.click(within(actions).getByRole('button', { name: '历史' }))
    expect(await screen.findByRole('dialog', { name: '版本历史' })).toBeInTheDocument()
  })

  it('shows a module’s one table without a tab, its caption read but not drawn', async () => {
    open('/m/notifications')
    const memory = part(await openSettings(), 'memory')
    const table = await within(memory).findByRole('table', { name: '重要的事' }, { timeout: 5000 })
    expect(within(memory).queryAllByRole('tab')).toHaveLength(0)
    expect(table.querySelector('caption')).toHaveClass('sr-only')
  })

  it('keeps the tabs of a module with two tables', async () => {
    open('/m/profession.clients')
    const memory = part(await openSettings(), 'memory')
    await waitFor(() => expect(within(memory).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['狗狗档案', '每次到店']), { timeout: 5000 })
    expect(within(memory).getByRole('table', { name: '狗狗档案' }).querySelector('caption')).toHaveClass('sr-only')
  })

  it('leaves the full pages as they were', async () => {
    open('/m/notifications/workflow')
    expect(await screen.findByText('版本 1（当前）', {}, { timeout: 5000 })).toBeInTheDocument()
    const hint = document.querySelector<HTMLElement>('[data-slot="workflow-hint"]')!
    expect(hint).not.toHaveClass('sr-only')
  })
})
