import { useState } from 'react'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Link, RouterProvider, useParams } from 'react-router'
import type { RouteObject } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { Providers } from '@/app/Providers'
import { SidebarGroup, SidebarItem } from '@/components/navigation'
import { Page } from '@/components/layout'
import { compactQuery } from '@/hooks/use-mobile'
import { LOCALE_STORAGE_KEY } from '@/i18n'
import {
  createRuntime,
  previewIds,
  resolveModule,
  RuntimeContext,
  sceneIds,
  storageKeys,
  typed,
  useRuntimeState,
  type Runtime,
  type RuntimeOptions,
} from '@/runtime'
import { memoryStorage } from '@/runtime/test-support'
import { axe } from '@/test/axe'
import { setMediaQuery } from '@/test/match-media'

import { ancestorsOf, routeAfterJump } from './crumbs'
import { step } from './in-app-history'
import { chromeOf, type ShellHandle } from './route'
import { roomyQuery, useShellDock } from './dock'
import { Shell } from './Shell'
import type { ShellSlots } from './slots'
import { ShellTourContext, TourRunningContext, type ShellTour } from './tour'
import { expandedQuery } from './use-media'

// The chat registers its real slots for every screen (`src/chat/shell-slots.tsx`); this file
// is about the shell and its own stand-ins, so the registration is left out here.
vi.mock('@/chat/shell-slots', () => ({}))

// R-05 – R-08 of docs/specs/lofi-prototype-shell.md: the shell's structure in
// each size class, the sidebar, the keyboard order and 状态预览 — the 时间推进
// device is gone (D-71); the tour's 返回上一步 stands at the header's end.

const appointments = 'profession.appointments'
const duration = 'profession.appointments.sub.duration'

function ModulePage() {
  const { id = '' } = useParams()
  const state = useRuntimeState()
  return (
    <Page title={resolveModule(state, id)?.module.name['zh-CN'] ?? id}>
      <button type="button">页面按钮</button>
      <Link to={`/m/${id}/workflow`}>流程</Link>
    </Page>
  )
}

function TestBar() {
  return (
    <section aria-label="测试栏">
      <button type="button">栏内按钮</button>
    </section>
  )
}

// A stand-in bar that docks at the inline end on demand (D-68), as the chat bar does once something is sent.
function DockingBar() {
  const [docked, setDocked] = useState(false)
  useShellDock(docked)
  return (
    <section aria-label="测试栏">
      <button type="button" onClick={() => setDocked((value) => !value)}>
        停靠
      </button>
    </section>
  )
}

function TestRecent() {
  return (
    <SidebarGroup label="最近对话">
      <SidebarItem icon={<svg />} label="一段对话" />
    </SidebarGroup>
  )
}

const standIns: ShellHandle = { shell: 'app', slots: { chatBar: TestBar } }

function routesWith(slots?: ShellSlots): RouteObject[] {
  return [
    {
      path: '/',
      element: <Shell slots={slots} />,
      children: [
        { path: '/m/:id', element: <ModulePage /> },
        { path: '/m/:id/workflow', element: <Page title="流程" /> },
        { path: '/topics', element: <Page title="话题" /> },
        { path: '/settings', element: <Page title="设置" /> },
        { path: '/dev/plain', element: <Page title="工具" /> },
        { path: '/dev/inside', element: <Page title="演示" />, handle: standIns },
        { index: true, element: <Page title="起始页" /> },
      ],
    },
  ]
}

type Size = 'compact' | 'medium' | 'expanded'

function setSize(size: Size, roomy = false) {
  act(() => {
    setMediaQuery(compactQuery, size === 'compact')
    setMediaQuery(expandedQuery, size === 'expanded')
    setMediaQuery(roomyQuery, size === 'expanded' && roomy)
  })
}

function open(
  path = '/m/notifications',
  options: {
    size?: Size
    scene?: string
    locale?: 'zh-CN' | 'en'
    slots?: ShellSlots
    runtime?: RuntimeOptions
    /** A step of the guided tour on the shell, as the tour would provide it (D-63). */
    tour?: ShellTour
    /** The tour under way elsewhere — on onboarding, before its first step on the shell (D-74). */
    running?: boolean
  } = {},
) {
  const { size = 'expanded', scene = 's2', locale = 'zh-CN', slots, tour = null, running = false } = options
  window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  setSize(size)
  const runtime: Runtime = createRuntime({ delay: 0, storage: null, search: `?scene=${scene}`, ...options.runtime })
  const router = createMemoryRouter(routesWith(slots), { initialEntries: [path] })
  const view = render(
    <Providers>
      <RuntimeContext value={runtime}>
        <ShellTourContext value={tour}>
          <TourRunningContext value={tour !== null || running}>
            <RouterProvider router={router} />
          </TourRunningContext>
        </ShellTourContext>
      </RuntimeContext>
    </Providers>,
  )
  return { runtime, router, ...view }
}

const nav = () => screen.getByRole('navigation', { name: '功能导航' })
const shellHeader = () => document.querySelector('[data-shell-header]')
/** The header's row in the shell's grid cell: the header and, while the tour runs, 返回上一步 (D-71). */
const shellTop = () => document.querySelector('[data-shell] > [data-shell-top]')
const announced = () => shellHeader()?.querySelector('[role="status"]')?.textContent
const stepBack = () => screen.getByRole('button', { name: '返回上一步' })

describe('the shell in each size class (R-05)', () => {
  it('expanded: the sidebar is open with its labels and headings; header, main and nothing under main', async () => {
    const { container } = open()
    expect(await screen.findByRole('heading', { level: 1, name: '通知' })).toBeInTheDocument()
    expect(within(nav()).getByText('我的店 · 宠物美容')).not.toHaveClass('sr-only')
    expect(within(nav()).getByRole('link', { name: '服务时长' })).toBeInTheDocument()
    // The trigger sits at the top of the sidebar, not in the header (D-53).
    expect(within(nav()).getByRole('button', { name: '展开或收起侧边栏' })).toHaveAttribute('aria-expanded', 'true')
    expect(shellHeader()).not.toContainElement(screen.getByRole('button', { name: '展开或收起侧边栏' }))
    // No prototype controls (D-71), and no 返回上一步 while no tour runs.
    expect(screen.queryByRole('button', { name: /原型控制/ })).toBeNull()
    expect(screen.queryByRole('button', { name: '返回上一步' })).toBeNull()
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('button', { name: '页面按钮' }))
    expect(container.querySelector('[data-shell-bar]')).toBeNull()
  })

  it('medium: an icon rail — names kept, sub-modules and headings not drawn; the trigger opens it until the size class changes', async () => {
    open('/m/notifications', { size: 'medium' })
    await screen.findByRole('heading', { level: 1 })
    expect(within(nav()).getByRole('link', { name: '消息' })).toBeInTheDocument()
    expect(within(nav()).getByText('我的店 · 宠物美容')).toHaveClass('sr-only')
    expect(within(nav()).queryByRole('link', { name: '服务时长' })).not.toBeInTheDocument()
    // In the rail the trigger is still at the top of the sidebar, so the rail opens from where it closed.
    const trigger = within(nav()).getByRole('button', { name: '展开或收起侧边栏' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(within(nav()).getByRole('link', { name: '服务时长' })).toBeInTheDocument()

    setSize('expanded')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    setSize('medium')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(within(nav()).queryByRole('link', { name: '服务时长' })).not.toBeInTheDocument()
  })

  it('compact: the sidebar is off the canvas until the header button opens it; a link closes the sheet', async () => {
    const { router } = open('/m/notifications', { size: 'compact' })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('navigation', { name: '功能导航' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '展开或收起侧边栏' }))
    const sheet = await screen.findByRole('dialog', { name: '功能导航' })
    await userEvent.click(within(sheet).getByRole('link', { name: '服务时长' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe(`/m/${duration}`)
    expect(await screen.findByRole('heading', { level: 1, name: '服务时长' })).toBeInTheDocument()
  })

  it.each(['compact', 'medium', 'expanded'] as const)('%s: the bottom row follows main and is not inside it', async (size) => {
    const { container } = open('/m/notifications', { size, slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    const row = container.querySelector('[data-shell-bar]')
    const main = screen.getByRole('main')
    expect(row).toContainElement(screen.getByRole('region', { name: '测试栏' }))
    // The row is the column's sibling (D-68): over its end now, beside it once the chat docks.
    expect(main.parentElement?.nextElementSibling).toBe(row)
    expect(main).not.toContainElement(row as HTMLElement)
    expect(main.previousElementSibling).toBe(shellTop())
    // The column is one grid cell as tall as the window and `main` is the part that scrolls.
    expect(main.parentElement).toHaveClass('h-svh', 'grid', 'grid-rows-1')
    expect(main).toHaveClass('row-start-1', 'overflow-y-auto')
  })

  it('the header and the bottom row are floating frosted panels over the two ends of main, which keeps their room (D-47, D-50)', async () => {
    const { container } = open('/m/notifications', { slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    const row = container.querySelector('[data-shell-bar]') as HTMLElement
    const main = screen.getByRole('main')
    // The header's row in the same cell as `main`, at its start; the row over the column's end (D-68); both above what a screen stacks.
    expect(shellTop()).toHaveClass('row-start-1', 'self-start')
    expect(shellTop()).toContainElement(shellHeader() as HTMLElement)
    expect(shellHeader()).toHaveClass('relative', 'z-10')
    expect(row).toHaveClass('absolute', 'inset-x-0', 'bottom-0', 'z-10')
    expect(row.parentElement).toBe(main.parentElement?.parentElement)
    expect(row.parentElement).toHaveClass('relative')
    // Each is a transparent row with room around a floating panel (D-50): frosted, rounded on every corner, ringed.
    for (const [bar, panel] of [
      [shellTop()!, shellHeader()!.querySelector(':scope > [data-shell-panel]')],
      [row, row.querySelector(':scope > [data-shell-panel]')],
    ] as const) {
      expect(bar).toHaveClass('pointer-events-none', 'p-2')
      expect(panel).toHaveClass(
        'surface-frosted',
        'bg-background',
        'rounded-xl',
        'ring-1',
        'pointer-events-auto',
      )
    }
    expect(main).toHaveClass('isolate')
    // The room of each bar, and the same again as scroll padding: a focused control is not left under one.
    expect(main).toHaveClass('pt-(--shell-header-size)', 'pb-(--shell-bar-size)')
    expect(main).toHaveClass('scroll-pt-(--shell-header-size)', 'scroll-pb-(--shell-bar-size)')
  })

  it('docked, the row is a column of its own at the inline end; under xl the sidebar folds to the rail until the dock goes (D-68)', async () => {
    const { container } = open('/m/notifications', { slots: { chatBar: DockingBar } })
    await screen.findByRole('heading', { level: 1 })
    const row = container.querySelector('[data-shell-bar]') as HTMLElement
    const sidebar = () => container.querySelector('[data-slot="sidebar"]')
    expect(sidebar()).toHaveAttribute('data-state', 'expanded')
    await userEvent.click(screen.getByRole('button', { name: '停靠' }))
    // The same element, now beside the page's column: as tall as the window, `w-sm` wide, not over the page.
    expect(container.querySelector('[data-shell-bar]')).toBe(row)
    expect(row).toHaveAttribute('data-docked')
    expect(row).toHaveClass('h-svh', 'w-sm', 'shrink-0')
    expect(row).not.toHaveClass('absolute', 'pointer-events-none')
    expect(row.querySelector(':scope > [data-shell-panel]')).toHaveClass('surface-frosted', 'flex-1', 'flex-col')
    expect(sidebar()).toHaveAttribute('data-state', 'collapsed')
    // Her own choice holds while the chat stays docked.
    await userEvent.click(within(nav()).getByRole('button', { name: '展开或收起侧边栏' }))
    expect(sidebar()).toHaveAttribute('data-state', 'expanded')
    await userEvent.click(screen.getByRole('button', { name: '停靠' }))
    expect(row).not.toHaveAttribute('data-docked')
    expect(row).toHaveClass('absolute', 'bottom-0')
    expect(sidebar()).toHaveAttribute('data-state', 'expanded')
  })

  it('docked in a window at least xl wide, the sidebar stays open (D-68)', async () => {
    const { container } = open('/m/notifications', { slots: { chatBar: DockingBar } })
    setSize('expanded', true)
    await screen.findByRole('heading', { level: 1 })
    await userEvent.click(screen.getByRole('button', { name: '停靠' }))
    expect(container.querySelector('[data-shell-bar]')).toHaveAttribute('data-docked')
    expect(container.querySelector('[data-slot="sidebar"]')).toHaveAttribute('data-state', 'expanded')
  })

  it('writes the size of each bar onto the shell and follows it as it changes (D-47)', async () => {
    const observed: { target: Element; notify: () => void }[] = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly notify: () => void
        constructor(callback: () => void) {
          this.notify = callback
        }
        observe(target: Element) {
          observed.push({ target, notify: this.notify })
        }
        disconnect() {}
      },
    )
    const sizes = new Map<Element, number>()
    const offsetHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return sizes.get(this) ?? 0
    })
    try {
      const { container } = open('/m/notifications', { slots: { chatBar: TestBar } })
      await screen.findByRole('heading', { level: 1 })
      const shell = container.querySelector('[data-shell]') as HTMLElement
      const row = container.querySelector('[data-shell-bar]') as HTMLElement
      // The header's row is measured: with 返回上一步 beside the header it is as tall as the taller of the two (D-71).
      expect(observed.map(({ target }) => target)).toEqual(expect.arrayContaining([shellTop(), row]))
      sizes.set(shellTop()!, 40)
      sizes.set(row, 96)
      act(() => observed.find(({ target }) => target === row)!.notify())
      expect(shell.style.getPropertyValue('--shell-header-size')).toBe('40px')
      expect(shell.style.getPropertyValue('--shell-bar-size')).toBe('96px')
    } finally {
      offsetHeight.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('the recent slot sits in the sidebar between the modules and the footer', async () => {
    open('/m/notifications', { slots: { sidebarRecent: TestRecent } })
    await screen.findByRole('heading', { level: 1 })
    const names = within(nav())
      .getAllByRole('list')
      .map((list) => list.getAttribute('aria-labelledby'))
      .map((id) => (id ? document.getElementById(id)?.textContent : null))
    expect(names).toEqual(expect.arrayContaining(['基础', '我的店 · 宠物美容', '最近对话', '设置与偏好']))
    expect(names.indexOf('最近对话')).toBeGreaterThan(names.indexOf('我的店 · 宠物美容'))
    expect(names.indexOf('最近对话')).toBeLessThan(names.indexOf('设置与偏好'))
  })

  it('a bare route gets main alone; a route may ask for the shell and bring stand-ins for the slots', async () => {
    expect(['/m/notifications', '/topics/t-1', '/chat/c-1', '/settings'].map(chromeOf)).toEqual(['app', 'app', 'app', 'app'])
    expect(['/', '/onboarding/profession', '/dev/components', '/no/such/page'].map(chromeOf)).toEqual(['bare', 'bare', 'bare', 'bare'])

    const plain = open('/dev/plain')
    expect(await screen.findByRole('heading', { level: 1, name: '工具' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(shellHeader()).toBeNull()
    expect(screen.queryByRole('link', { name: '跳到主要内容' })).not.toBeInTheDocument()
    plain.unmount()

    open('/dev/inside')
    expect(await screen.findByRole('heading', { level: 1, name: '演示' })).toBeInTheDocument()
    expect(nav()).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '测试栏' })).toBeInTheDocument()
  })

  it('has no accessibility violation and no English name in zh-CN', async () => {
    const { container } = open(`/m/${duration}`, { scene: 's3', slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1, name: '服务时长' })
    expect(await axe(container)).toHaveNoViolations()
    const names = [...container.querySelectorAll('[aria-label]')].map((element) => element.getAttribute('aria-label') ?? '')
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) expect(name).not.toMatch(/[A-Za-z]{3,}/)
  })
})

describe('the sidebar (R-06)', () => {
  const linkNames = () =>
    within(nav())
      .getAllByRole('link')
      .map((link) => link.textContent)

  it('lists the seven base entries, the profession heading with its modules and nested sub-modules, and 设置', async () => {
    open()
    await screen.findByRole('heading', { level: 1 })
    expect(linkNames()).toEqual([
      '通知',
      '消息',
      '日程',
      '待办',
      '邮件',
      '文件',
      '话题',
      '预约',
      '预约确认',
      '服务时长',
      '顾客与宠物',
      '商品与库存',
      '排班',
      '设置',
    ])
    const base = within(nav()).getByRole('list', { name: '基础' })
    expect(within(base).getAllByRole('link')).toHaveLength(7)
    expect(within(base).getByRole('link', { name: '话题' })).toHaveAttribute('href', '/topics')
    const profession = within(nav()).getByRole('list', { name: '我的店 · 宠物美容' })
    const parent = within(profession).getByRole('link', { name: '预约' }).closest('li') as HTMLElement
    expect(within(parent).getByRole('link', { name: '服务时长' })).toHaveAttribute('href', `/m/${duration}`)
    expect(within(nav()).getByRole('link', { name: '设置' })).toHaveAttribute('href', '/settings')
    // No preferences menu (D-50): the language lives in 设置 alone (no appearance choice at all, D-72).
    expect(within(nav()).queryByRole('button', { name: '偏好设置' })).toBeNull()
  })

  it('shows renameModule, addModule, removeModule and createSubModule at once', async () => {
    const { runtime } = open()
    await screen.findByRole('heading', { level: 1 })
    act(() => runtime.actions.renameModule({ moduleId: appointments, name: '预约与到店' }))
    expect(within(nav()).getByRole('link', { name: '预约与到店' })).toBeInTheDocument()
    expect(within(nav()).queryByRole('link', { name: '预约' })).not.toBeInTheDocument()

    act(() => void runtime.actions.addModule({ name: '会员' }))
    expect(within(within(nav()).getByRole('list', { name: '我的店 · 宠物美容' })).getByRole('link', { name: '会员' })).toBeInTheDocument()

    act(() => runtime.actions.removeModule('profession.shifts'))
    expect(within(nav()).queryByRole('link', { name: '排班' })).not.toBeInTheDocument()

    act(() => void runtime.actions.createSubModule({ parentId: appointments, name: typed('生日提醒') }))
    const parent = within(nav()).getByRole('link', { name: '预约与到店' }).closest('li') as HTMLElement
    expect(within(parent).getByRole('link', { name: '生日提醒' })).toBeInTheDocument()
  })

  it('keeps its modules under every forced preview: it reads the state, not a resource', async () => {
    const { runtime } = open()
    await screen.findByRole('heading', { level: 1 })
    for (const preview of previewIds) {
      act(() => runtime.actions.setPreview(preview))
      expect(linkNames(), preview).toHaveLength(14)
    }
  })

  it('says how many things wait for her beside 通知, in words', async () => {
    open('/m/notifications', { scene: 's3' })
    await screen.findByRole('heading', { level: 1 })
    expect(within(nav()).getByRole('link', { name: /^通知\s*1 项等待你确认$/ })).toBeInTheDocument()
  })

  it('marks the open destination: the sub-module itself when open, its parent in the rail', async () => {
    open(`/m/${duration}`)
    await screen.findByRole('heading', { level: 1, name: '服务时长' })
    expect(within(nav()).getByRole('link', { name: '服务时长' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav()).getByRole('link', { name: '预约' })).not.toHaveAttribute('aria-current')
    setSize('medium')
    expect(within(nav()).getByRole('link', { name: '预约' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav()).getAllByRole('link').filter((link) => link.hasAttribute('aria-current'))).toHaveLength(1)
  })

  it('en: labels are in English, on one line, cut short rather than wrapped (D-76)', async () => {
    open('/m/notifications', { locale: 'en' })
    await screen.findByRole('heading', { level: 1 })
    const english = screen.getByRole('navigation', { name: 'Feature navigation' })
    const label = within(english).getByText('Clients and pets')
    expect(label).toHaveClass('truncate')
    expect(label).toHaveAttribute('data-matrix-allow', 'clip')
    expect(label.className).not.toMatch(/whitespace-normal|wrap-anywhere/)
    expect(within(english).getByText('My shop · Pet grooming')).toBeInTheDocument()
  })
})

describe('keyboard and focus (R-07)', () => {
  it.each(['expanded', 'medium'] as const)('%s: Tab goes skip link, sidebar, header, main, bottom row', async (size) => {
    open('/m/notifications', { size, slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    const last = screen.getByRole('button', { name: '栏内按钮' })
    const stops: Element[] = []
    for (let i = 0; i < 40 && document.activeElement !== last; i += 1) {
      await userEvent.tab()
      stops.push(document.activeElement as Element)
    }
    const at = (element: Element) => stops.indexOf(element)
    const order = [
      screen.getByRole('link', { name: '跳到主要内容' }),
      within(nav()).getByRole('button', { name: '展开或收起侧边栏' }),
      within(nav()).getByRole('link', { name: '通知' }),
      within(nav()).getByRole('link', { name: '设置' }),
      // The header's row ends with 重新体验 while no tour runs (D-74).
      screen.getByRole('button', { name: '重新体验' }),
      screen.getByRole('button', { name: '页面按钮' }),
      last,
    ].map(at)
    expect(order[0]).toBe(0)
    expect(order).not.toContain(-1)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    // No trap: every stop was taken once.
    expect(new Set(stops).size).toBe(stops.length)
  })

  it('compact: Tab goes skip link, header button, 重新体验, main, bottom row', async () => {
    open('/m/notifications', { size: 'compact', slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    const names: string[] = []
    for (let i = 0; i < 6; i += 1) {
      await userEvent.tab()
      names.push(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '')
    }
    expect(names).toEqual(['跳到主要内容', '展开或收起侧边栏', '重新体验', '页面按钮', '流程', '栏内按钮'])
  })

  it('the skip link moves focus to main', async () => {
    open()
    await screen.findByRole('heading', { level: 1 })
    await userEvent.tab()
    expect(screen.getByRole('link', { name: '跳到主要内容' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('a route change moves focus to the h1 and names the document; the first screen leaves focus alone', async () => {
    open()
    await screen.findByRole('heading', { level: 1, name: '通知' })
    expect(document.body).toHaveFocus()
    await waitFor(() => expect(document.title).toBe('通知 · Personal Agent'))

    await userEvent.click(within(nav()).getByRole('link', { name: '服务时长' }))
    const heading = await screen.findByRole('heading', { level: 1, name: '服务时长' })
    await waitFor(() => expect(heading).toHaveFocus())
    await waitFor(() => expect(document.title).toBe('服务时长 · Personal Agent'))

    await userEvent.click(screen.getByRole('link', { name: '流程' }))
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: '流程' })).toHaveFocus())
  })

  it('the breadcrumb names the open page by its h1 and the levels above it from the address', async () => {
    const { runtime } = open(`/m/${duration}`)
    await screen.findByRole('heading', { level: 1, name: '服务时长' })
    const crumbs = () => screen.getByRole('navigation', { name: '当前位置' })
    await waitFor(() => expect(within(crumbs()).getAllByText('服务时长').length).toBeGreaterThan(0))
    expect(within(crumbs()).getAllByRole('link', { name: '预约' })[0]).toHaveAttribute('href', `/m/${appointments}`)

    await userEvent.click(screen.getByRole('link', { name: '流程' }))
    await waitFor(() => expect(within(crumbs()).getAllByText('流程').length).toBeGreaterThan(0))
    expect(within(crumbs()).getAllByRole('link', { name: '服务时长' })[0]).toHaveAttribute('href', `/m/${duration}`)

    const state = runtime.getState()
    const names = { topics: '话题', settings: '设置' }
    expect(ancestorsOf('/settings/accounts', state, 'zh-CN', names).ancestors).toEqual([{ label: '设置', to: '/settings' }])
    expect(ancestorsOf('/topics', state, 'zh-CN', names)).toEqual({ ancestors: [], fallback: '话题' })
    const conversation = state.conversations[0]
    expect(ancestorsOf(`/chat/${conversation.id}`, state, 'zh-CN', names).ancestors.map((crumb) => crumb.to)).toEqual([
      '/topics',
      `/topics/${conversation.topicId}`,
    ])
  })
})

describe('返回 — back to where she came from (D-53)', () => {
  const back = () => within(shellHeader() as HTMLElement).getByRole('button', { name: '返回' })

  it('goes back along the path she took inside the app, and is not drawn on a first top-level screen', async () => {
    const { router } = open('/m/notifications')
    await screen.findByRole('heading', { level: 1, name: '通知' })
    expect(screen.queryByRole('button', { name: '返回' })).toBeNull()

    await userEvent.click(within(nav()).getByRole('link', { name: '预约' }))
    await screen.findByRole('heading', { level: 1, name: '预约' })
    await userEvent.click(screen.getByRole('link', { name: '流程' }))
    await screen.findByRole('heading', { level: 1, name: '流程' })

    await userEvent.click(back())
    await screen.findByRole('heading', { level: 1, name: '预约' })
    expect(router.state.historyAction).toBe('POP')
    // 预约 has no level above, but she came from 通知: back goes there, not up.
    await userEvent.click(back())
    await screen.findByRole('heading', { level: 1, name: '通知' })
    expect(router.state.location.pathname).toBe('/m/notifications')
    expect(screen.queryByRole('button', { name: '返回' })).toBeNull()
  })

  it('opened by its address, goes up the breadcrumb in place of the open entry until a top-level screen', async () => {
    const { router } = open(`/m/${duration}/workflow`)
    await screen.findByRole('heading', { level: 1, name: '流程' })
    await userEvent.click(back())
    await screen.findByRole('heading', { level: 1, name: '服务时长' })
    expect(router.state.historyAction).toBe('REPLACE')
    await userEvent.click(back())
    await screen.findByRole('heading', { level: 1, name: '预约' })
    expect(router.state.location.pathname).toBe(`/m/${appointments}`)
    expect(screen.queryByRole('button', { name: '返回' })).toBeNull()
  })

  it('works from the keyboard and is named in English', async () => {
    const { router } = open('/m/notifications/workflow', { locale: 'en' })
    await screen.findByRole('heading', { level: 1, name: '流程' })
    const button = within(shellHeader() as HTMLElement).getByRole('button', { name: 'Back' })
    button.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/notifications'))
  })

  it('keeps a copy of the history: push, replace, pop, and a pop to an entry it never saw starts afresh', () => {
    const a = { key: 'a', pathname: '/m/a', app: true }
    const b = { key: 'b', pathname: '/m/b', app: true }
    const c = { key: 'c', pathname: '/onboarding/profession', app: false }
    let history = step(null, 'POP', a)
    expect(history).toEqual({ entries: [a], index: 0 })
    history = step(history, 'PUSH', b)
    expect(history).toEqual({ entries: [a, b], index: 1 })
    expect(step(history, 'PUSH', b)).toBe(history)
    expect(step(history, 'REPLACE', c)).toEqual({ entries: [a, c], index: 1 })
    expect(step(history, 'POP', a)).toEqual({ entries: [a, b], index: 0 })
    expect(step(step(history, 'POP', a), 'PUSH', c)).toEqual({ entries: [a, c], index: 1 })
    const z = { key: 'z', pathname: '/m/z', app: true }
    expect(step(history, 'POP', z)).toEqual({ entries: [z], index: 0 })
  })
})

describe('no prototype controls; 状态预览 from the address (R-08 as amended by D-71)', () => {
  it('the header offers no scene to choose, no 上一幕 / 下一幕, no 状态预览 menu and no 重新开始', async () => {
    open('/m/notifications', { scene: 's0' })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: /原型控制|时间推进/ })).toBeNull()
    for (const name of ['上一幕', '下一幕', '重新开始（回到首次使用）', '状态预览']) expect(screen.queryByText(name)).toBeNull()
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.queryAllByRole('menuitemradio')).toHaveLength(0)
  })

  it('the story still runs on its scenes: the scene the runtime holds survives a reload; a forced preview does not', async () => {
    const storage = memoryStorage()
    const { runtime } = open('/m/notifications', { runtime: { storage, search: '' } })
    await screen.findByRole('heading', { level: 1 })
    expect(runtime.getState().scene).toBe(sceneIds[0])
    act(() => {
      runtime.actions.jumpToScene('s4')
      runtime.actions.setPreview('error')
    })
    expect(storage.items.get(storageKeys.scene)).toBe('s4')
    const reloaded = createRuntime({ delay: 0, storage, search: '' }).getState()
    expect(reloaded.scene).toBe('s4')
    expect(reloaded.preview).toBe('normal')
  })

  it('?preview= forces a state, says so in a line with 恢复正常, survives navigation, and 恢复正常 takes it out of the address', async () => {
    const { runtime, router, container } = open('/m/notifications?scene=s2&preview=long&tab=1', { runtime: { search: '?scene=s2&preview=long' } })
    await screen.findByRole('heading', { level: 1 })
    const line = () => container.querySelector('[data-shell-preview]')
    expect(runtime.getState().preview).toBe('long')
    expect(line()).toHaveTextContent('原型状态预览：正在预览「超长内容」状态')

    await userEvent.click(within(nav()).getByRole('link', { name: '消息' }))
    await screen.findByRole('heading', { level: 1, name: '消息' })
    expect(line()).toHaveTextContent('原型状态预览：正在预览「超长内容」状态')

    await router.navigate('/m/notifications?scene=s2&preview=long&tab=1')
    await screen.findByRole('heading', { level: 1, name: '通知' })
    await userEvent.click(within(line() as HTMLElement).getByRole('button', { name: '恢复正常' }))
    expect(runtime.getState().preview).toBe('normal')
    expect(line()).toBeNull()
    expect(announced()).toBe('预览已结束：各页面恢复显示自己的状态')
    await waitFor(() => expect(router.state.location.search).toBe('?scene=s2&tab=1'))
  })

  it('where a scene change leaves her: on the open route when it exists in the new scene, else on 通知', () => {
    const state = createRuntime({ delay: 0, storage: null, search: '?scene=e1' }).getState()
    expect(routeAfterJump(`/m/${duration}`, state)).toBe('/m/notifications')
    expect(routeAfterJump('/m/notifications/workflow', state)).toBeNull()
    expect(routeAfterJump('/topics', state)).toBeNull()
    expect(routeAfterJump('/chat/no-such-conversation', state)).toBe('/m/notifications')
    expect(routeAfterJump('/topics/no-such-topic', state)).toBe('/m/notifications')
    expect(routeAfterJump('/settings/accounts', state)).toBeNull()
    const later = createRuntime({ delay: 0, storage: null, search: '?scene=s3' }).getState()
    expect(routeAfterJump(`/m/${duration}`, later)).toBeNull()
  })

  it('en: the preview line is in English', async () => {
    const { container } = open('/m/notifications', { locale: 'en', runtime: { search: '?scene=s2&preview=error' } })
    await screen.findByRole('heading', { level: 1 })
    expect(container.querySelector('[data-shell-preview]')).toHaveTextContent('Prototype state preview: previewing the “Error” state')
    expect(within(container.querySelector('[data-shell-preview]') as HTMLElement).getByRole('button', { name: 'Back to normal' })).toBeInTheDocument()
  })
})

describe('返回上一步 of the guided tour at the header’s end (D-71)', () => {
  const tourStep = (back = vi.fn()): ShellTour => ({ back })

  it('stands at the end of the header’s row, a frosted panel of its own outside the header, and goes one step back', async () => {
    const back = vi.fn()
    open('/m/notifications', { tour: tourStep(back), slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    const panel = stepBack().closest('[data-shell-back]') as HTMLElement
    expect(shellTop()?.lastElementChild).toBe(panel)
    expect(shellHeader()).not.toContainElement(stepBack())
    expect(panel).toHaveClass('surface-frosted', 'rounded-xl', 'ring-1', 'pointer-events-auto')
    await userEvent.click(stepBack())
    expect(back).toHaveBeenCalledTimes(1)
  })

  it('is never held away: outside every region the tour or a window makes inert, let through by the lock, over the kit’s overlays, never disabled', async () => {
    open('/m/notifications', { tour: tourStep(), slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    // The tour holds the header, `main`, the sidebar and the bar away by making them inert (D-60); 功能设置's window the header (D-62).
    for (const region of ['[data-shell-header]', 'main#main', '[data-shell-bar]', '[data-slot="sidebar-inner"]']) {
      const element = document.querySelector<HTMLElement>(region)
      expect(element, region).not.toBeNull()
      expect(element).not.toContainElement(stepBack())
    }
    expect(stepBack().closest('[inert]')).toBeNull()
    expect(stepBack().closest('[data-guide-free]')).not.toBeNull()
    expect(stepBack().closest('[data-shell-back]')).toHaveClass('z-70')
    expect(stepBack()).toBeEnabled()
  })

  it('works from the keyboard: Tab reaches it after the header, Enter goes back', async () => {
    const back = vi.fn()
    open('/m/notifications', { tour: tourStep(back), slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    for (let i = 0; i < 40 && document.activeElement !== stepBack(); i += 1) await userEvent.tab()
    expect(stepBack()).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(back).toHaveBeenCalledTimes(1)
    await userEvent.tab()
    expect(screen.getByRole('button', { name: '页面按钮' })).toHaveFocus()
  })

  it('is not drawn while no tour runs on the shell', async () => {
    open('/m/notifications')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: '返回上一步' })).toBeNull()
    expect(document.querySelector('[data-shell-back]')).toBeNull()
  })

  it('en: is named Back a step', async () => {
    open('/m/notifications', { locale: 'en', tour: tourStep() })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByRole('button', { name: 'Back a step' })).toBeInTheDocument()
  })
})

describe('重新体验 at the header’s end while no tour runs (D-74)', () => {
  const startOver = () => screen.getByRole('button', { name: '重新体验' })

  it('stands where 返回上一步 does, a frosted panel of its own outside the header, when no tour runs', async () => {
    open('/m/notifications', { slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    const panel = startOver().closest('[data-shell-start-over]') as HTMLElement
    expect(shellTop()?.lastElementChild).toBe(panel)
    expect(shellHeader()).not.toContainElement(startOver())
    expect(panel).toHaveClass('surface-frosted', 'rounded-xl', 'ring-1', 'pointer-events-auto')
    expect(startOver()).toBeEnabled()
    expect(screen.queryByRole('button', { name: '返回上一步' })).toBeNull()
  })

  it('is never drawn with 返回上一步: not while the tour runs on the shell, nor while it runs on onboarding on its way here', async () => {
    const { unmount } = open('/m/notifications', { tour: { back: vi.fn() } })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByRole('button', { name: '返回上一步' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '重新体验' })).toBeNull()
    unmount()
    // Between onboarding's 完成 and the first step on the shell the tour has no shell step yet: neither is drawn.
    open('/m/notifications', { running: true })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: '重新体验' })).toBeNull()
    expect(screen.queryByRole('button', { name: '返回上一步' })).toBeNull()
  })

  it('starts over from first use: the first scene, not onboarded, the shop’s look, pins and preview gone, nothing kept, at the start page in place of this entry', async () => {
    const storage = memoryStorage({ [storageKeys.onboarded]: '1', [storageKeys.brand]: 'red', [storageKeys.logo]: '1', [storageKeys.scene]: 's4' })
    const { runtime, router } = open('/m/notifications', { runtime: { storage, search: '' }, slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1, name: '通知' })
    expect(runtime.getState().onboarded).toBe(true)
    expect(runtime.getState().brand).toEqual({ palette: 'red', logo: true })
    act(() => {
      runtime.actions.togglePin({ moduleId: 'notifications', blockKey: 'any' })
      runtime.actions.addModule({ name: '新功能' })
      runtime.actions.setPreview('long')
    })
    await userEvent.click(startOver())
    const state = runtime.getState()
    expect(state.scene).toBe(sceneIds[0])
    expect(state.onboarded).toBe(false)
    expect(state.brand).toEqual({ palette: 'stock', logo: false })
    expect(state.pins).toEqual({})
    expect(state.preview).toBe('normal')
    // The whole story as a first visit finds it: conversations, modules and what she built included.
    const { epoch: _restarted, ...rest } = state
    const { epoch: _fresh, ...first } = createRuntime({ delay: 0, storage: memoryStorage(), search: '' }).getState()
    expect(rest).toEqual(first)
    for (const key of Object.values(storageKeys)) expect(storage.items.has(key), key).toBe(false)
    await screen.findByRole('heading', { level: 1, name: '起始页' })
    expect(router.state.location.pathname).toBe('/')
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('works from the keyboard: Tab reaches it after the header, Enter starts over', async () => {
    const { runtime } = open('/m/notifications', { slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    for (let i = 0; i < 40 && document.activeElement !== startOver(); i += 1) await userEvent.tab()
    expect(startOver()).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await screen.findByRole('heading', { level: 1, name: '起始页' })
    expect(runtime.getState().scene).toBe(sceneIds[0])
  })

  it('has no axe violations', async () => {
    const { container } = open('/m/notifications', { slots: { chatBar: TestBar } })
    await screen.findByRole('heading', { level: 1 })
    expect(await axe(container)).toHaveNoViolations()
  })

  it('en: is named Start over', async () => {
    open('/m/notifications', { locale: 'en' })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByRole('button', { name: 'Start over' })).toBeInTheDocument()
  })
})
