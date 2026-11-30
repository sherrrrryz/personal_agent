import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { Providers } from '@/app/Providers'
import { buildRoutes } from '@/app/router'
import { toast } from '@/components/feedback'
import { compactQuery } from '@/hooks/use-mobile'
import { LOCALE_STORAGE_KEY } from '@/i18n'
import { createRuntime, RuntimeContext, storageKeys, type Runtime } from '@/runtime'
import { memoryStorage } from '@/runtime/test-support'
import { expandedQuery } from '@/shell/use-media'
import { axe } from '@/test/axe'
import { setMediaQuery } from '@/test/match-media'

import { reentryPath } from './paths'

// B-14 and B-15 of docs/specs/lofi-prototype-screens.md: the three onboarding
// steps on the app's own routes, the first run from `/` to 通知, the states of
// each step under 状态预览, and re-entry from `settings.profession` (D-36).

const answers = [
  '我开了一家宠物美容店，我是店长，叫周岚。',
  '连我三个人：我和两位美容师小陈、阿杰。顾客先预约，我按美容师排时间；店里也卖香波、狗粮这些商品。',
  '每天晚上给第二天的顾客发预约确认，每周排一次班，库存低了要补货。',
  '品种、毛长、体型、主人，还有性格和每次来做了多久。预约记在日历里，和顾客用微信联系，收款用收款码。',
]
const proposed = ['预约', '顾客与宠物', '商品与库存', '排班']

function open(path: string, options: { search?: string; storage?: ReturnType<typeof memoryStorage> | null; locale?: 'zh-CN' | 'en' } = {}) {
  const { search = '', storage = null, locale = 'zh-CN' } = options
  window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  act(() => {
    setMediaQuery(compactQuery, false)
    setMediaQuery(expandedQuery, true)
  })
  const runtime: Runtime = createRuntime({ delay: 0, storage, search })
  const router = createMemoryRouter(buildRoutes(), { initialEntries: [path] })
  const view = render(
    <Providers>
      <RuntimeContext value={runtime}>
        <RouterProvider router={router} />
      </RuntimeContext>
    </Providers>,
  )
  return { runtime, router, ...view }
}

/** 下一步, inside the AI's closing summary in the conversation (D-54). */
const nextButton = () => {
  const log = screen.queryByRole('log', { name: '职业访谈' })
  const button = log ? within(log).queryByRole('button', { name: '下一步' }) : null
  // It is part of the AI's message, not a control under the conversation.
  return button?.closest('[data-author]')?.getAttribute('data-author') === 'ai' ? button : null
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
/**
 * The tour's step while it runs on onboarding, else null: the place it keeps for the tab. (Its tip needs
 * layout, which jsdom has not; 返回上一步 is no sign of it — it is there outside the tour too, D-57 amended.)
 */
const touring = () => window.sessionStorage.getItem('pa.tour')
const rows = () => within(screen.getByRole('list', { name: '职业功能' })).getAllByRole('listitem')

/** The welcome over a first run's first step (D-56; on the welcome step, D-66): she reads it and presses 开始体验. */
async function closeWelcome() {
  const welcome = await screen.findByRole('dialog', { name: '欢迎体验 Personal Agent' })
  await userEvent.click(within(welcome).getByRole('button', { name: '开始体验' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

/** The start of a first run (D-66): the welcome, 工作, the demo upload, a colour, 下一步 — then the interview. */
async function throughStart(colour = '橙') {
  await closeWelcome()
  await heading('你好，我是你的 AI 助手')
  await userEvent.click(screen.getByRole('button', { name: /^工作/ }))
  await heading('让它看起来像你的店')
  await userEvent.click(screen.getByRole('button', { name: '选择文件' }))
  await userEvent.click(await screen.findByRole('radio', { name: colour }))
  await userEvent.click(screen.getByRole('button', { name: '下一步' }))
  await heading('先聊聊你的工作')
}

/** Her scripted answer types itself into the composer (D-48); she sends it. Reduced motion puts it there at once. */
async function sendScripted(answer: string) {
  await waitFor(() => expect(screen.getByRole('textbox', { name: '你的回答' })).toHaveValue(answer))
  await userEvent.click(screen.getByRole('button', { name: '发送' }))
}

async function interview() {
  setMediaQuery('(prefers-reduced-motion: reduce)', true)
  for (const answer of answers) await sendScripted(answer)
  // The summary has arrived, and with it 下一步, inside the AI's message (D-54).
  await waitFor(() => expect(nextButton()).toBeInTheDocument())
}

afterEach(() => {
  act(() => toast.dismiss())
  // The shop's colour (D-66) is put on <html>, which outlives a test's render.
  document.documentElement.removeAttribute('data-brand')
})

describe('onboarding, the first run (B-14)', () => {
  it('leads from / through the five steps to 通知, and is not shown again', async () => {
    const storage = memoryStorage()
    const { router, runtime, container } = open('/', { storage })

    // Step 1: `/` opens the welcome step under the welcome dialog (D-56, D-66): her role, the AI, the
    // guided tour, and that no AI is connected.
    const welcome = await screen.findByRole('dialog', { name: '欢迎体验 Personal Agent' })
    expect(within(welcome).getAllByRole('listitem').map((point) => point.querySelector('[data-slot=item-title]')?.textContent)).toEqual([
      '你是一家宠物美容店的店长',
      '你需要一个 AI 助手来打理整个店',
      '先跟着引导走，之后自由探索',
      '这是一个原型，没有接入 AI',
    ])
    expect(within(welcome).getByText(/引导期间只有它指向的按钮能点/)).toBeInTheDocument()
    // That she is free once it ends is said by the point's title (D-56), not again in its body (D-70).
    expect(within(welcome).queryByText(/引导结束后/)).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
    expect(router.state.location.pathname).toBe('/onboarding/welcome')
    await closeWelcome()

    // The welcome step (D-66): who the AI is, and 个人生活 or 工作 — only 工作 leads on.
    await heading('你好，我是你的 AI 助手')
    expect(screen.getByText('第 1 步，共 5 步')).toBeInTheDocument()
    expect(screen.getByText(/我先了解你怎么工作，再为你搭好要用的页面/)).toBeInTheDocument()
    const life = screen.getByRole('button', { name: /^个人生活/ })
    expect(life).toHaveAttribute('aria-disabled', 'true')
    expect(life).toHaveAccessibleName(/原型只演示工作方向/)
    await userEvent.click(life)
    expect(router.state.location.pathname).toBe('/onboarding/welcome')
    expect(await axe(container)).toHaveNoViolations()
    // 工作 is an enabled button named by what it shows, and answers the pointer (D-66 amended).
    const work = screen.getByRole('button', { name: /^工作\s*你的店、顾客和每天的经营/ })
    expect(work).toBeEnabled()
    expect(work).not.toHaveAttribute('aria-disabled')
    expect(work).toHaveClass('[button]:not-aria-disabled:hover:bg-muted')
    await userEvent.click(work)

    // The brand step (D-66): the demo upload puts the prepared logo up; a colour re-themes the app at once.
    await heading('让它看起来像你的店')
    expect(screen.getByText('第 2 步，共 5 步')).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-checked'))).toHaveLength(9)
    expect(screen.getByRole('radio', { name: '默认' })).toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: '选择文件' }))
    expect(await screen.findByRole('img', { name: '店铺 logo' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: '橙' }))
    expect(document.documentElement).toHaveAttribute('data-brand', 'orange')
    expect(runtime.getState().brand).toEqual({ palette: 'orange', logo: true })
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(screen.getByRole('button', { name: '下一步' }))

    await heading('先聊聊你的工作')
    expect(router.state.location.pathname).toBe('/onboarding/profession')
    expect(screen.getByText('第 3 步，共 5 步')).toBeInTheDocument()
    expect(screen.getByText('你好，我先了解一下你的工作。你是做什么的？')).toBeInTheDocument()
    // No 下一步 yet, and no 继续 or note under the conversation (D-54).
    expect(screen.queryByRole('button', { name: '下一步' })).toBeNull()
    expect(screen.queryByRole('button', { name: '继续' })).toBeNull()
    expect(await axe(container)).toHaveNoViolations()

    // Her four scripted answers; the AI closes naming the four modules.
    await interview()
    expect(await screen.findByText(/我建议从四个功能开始：预约、顾客与宠物、商品与库存、排班。/)).toBeInTheDocument()
    await userEvent.click(nextButton()!)

    // Step 2: the four proposed modules, one line each.
    await heading('你的功能')
    expect(screen.getByText('第 4 步，共 5 步')).toBeInTheDocument()
    await waitFor(() => expect(rows()).toHaveLength(4))
    const set = runtime.getState().modules.filter((module) => module.kind === 'profession')
    expect(set.map((module) => module.name['zh-CN'])).toEqual(proposed)
    rows().forEach((row, index) => {
      expect(row).toHaveTextContent(proposed[index])
      expect(row).toHaveTextContent(set[index].description['zh-CN'])
    })

    // The tour points only at 确认并生成 here (D-58); 移除 and 添加功能 answer when she tries them.
    // 移除 is refused, and the toast says why.
    await userEvent.click(screen.getByRole('button', { name: '移除「预约」' }))
    expect(await screen.findByText('「预约」不能移除，移除会影响后续流程。')).toBeInTheDocument()
    expect(rows()).toHaveLength(4)

    // 添加功能 is a demonstration: the dialog says so, and saving adds nothing.
    await userEvent.click(screen.getByRole('button', { name: '添加功能' }))
    const add = within(await screen.findByRole('dialog', { name: '添加功能' }))
    expect(add.getByText('这只是演示，填写的内容不会真的添加功能。')).toHaveClass('sr-only')
    await userEvent.type(add.getByRole('textbox', { name: '名称' }), '寄养')
    await userEvent.type(add.getByRole('textbox', { name: '它要做什么' }), '记录寄养的狗和天数。')
    await userEvent.click(add.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(rows()).toHaveLength(4)
    expect(runtime.getState().modules.some((module) => module.custom)).toBe(false)
    expect(await axe(container)).toHaveNoViolations()

    await userEvent.click(screen.getByRole('button', { name: '确认并生成' }))

    // Step 3: the tour's last step is 完成 (D-59) — 更多 and 连接 wait (connecting is tested without the tour below).
    await heading('连接账号')
    expect(screen.getByText('第 5 步，共 5 步')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: '更多（12）' }))
    expect(screen.queryByRole('button', { name: '连接「Figma」' })).toBeNull()
    expect(screen.getByRole('button', { name: '返回上一步' })).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()

    // 完成 lands on 通知.
    await userEvent.click(screen.getByRole('button', { name: '完成' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/notifications'))
    expect(storage.items.get(storageKeys.onboarded)).toBe('1')
    // Her shop's look stays (D-66): the colour on the whole app, the logo at the head of the sidebar.
    expect(document.documentElement).toHaveAttribute('data-brand', 'orange')
    expect(within(screen.getByRole('navigation', { name: '功能导航' })).getByRole('img', { name: '店铺 logo' })).toBeInTheDocument()
    expect([storage.items.get(storageKeys.brand), storage.items.get(storageKeys.logo)]).toEqual(['orange', '1'])
  })

  it('a reload after onboarding opens 通知, not step 1', async () => {
    const { router } = open('/', { storage: memoryStorage({ [storageKeys.onboarded]: '1' }) })
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/notifications'))
    // Nor the tour, nor its end (D-69): no tip, no lock, no dialog.
    await heading('通知')
    expect(document.querySelector('[data-guide-tip]')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.querySelector('[inert]')).toBeNull()
  })

  it('step 1 in its states: a reply arriving, a reply that failed with retry, and the long interview', async () => {
    const loading = open('/onboarding/profession', { search: '?preview=loading' })
    await heading('先聊聊你的工作')
    expect(screen.getByText('正在回答…')).toBeInTheDocument()
    expect(screen.getByText(answers[0])).toBeInTheDocument()
    loading.unmount()

    const failed = open('/onboarding/profession', { search: '?preview=error' })
    await heading('先聊聊你的工作')
    expect(screen.getByText('回答失败。')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '重试' }))
    // Under 出错 the retry fails again, in the list.
    expect(await screen.findByText('回答失败。')).toBeInTheDocument()
    failed.unmount()

    open('/onboarding/profession', { search: '?preview=long' })
    await heading('先聊聊你的工作')
    expect(screen.getByRole('log', { name: '职业访谈' }).querySelectorAll('[data-author]')).toHaveLength(40)
    expect(nextButton()).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: '你的回答' })).toBeDisabled()
    // Her bubbles are the kit's bubble on the page's own background — white in light mode (D-54).
    const mine = screen.getByRole('log', { name: '职业访谈' }).querySelectorAll('[data-author=user] [data-slot=bubble]')
    expect(mine.length).toBeGreaterThan(0)
    for (const bubble of mine) expect(bubble).toHaveAttribute('data-variant', 'outline')
  })

  it('step 2 in its states: generating, failed with 重试 and 返回上一步, empty with the reason, twelve modules', async () => {
    const loading = open('/onboarding/modules', { search: '?preview=loading' })
    await heading('你的功能')
    expect(screen.getByText('正在生成功能建议…')).toBeInTheDocument()
    loading.unmount()

    const failed = open('/onboarding/modules', { search: '?preview=error' })
    expect(await screen.findByText('生成失败')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '返回上一步' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '确认并生成' })).toHaveAttribute('aria-disabled', 'true')
    failed.unmount()

    const empty = open('/onboarding/modules', { search: '?preview=empty' })
    expect(await screen.findByText('还没有功能')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '添加功能' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '确认并生成' })).toHaveAccessibleDescription('至少添加一个功能才能继续。')
    empty.unmount()

    open('/onboarding/modules', { search: '?preview=long' })
    await waitFor(() => expect(rows()).toHaveLength(12))
  })

  it('step 2 after the tour (D-58): 重命名 works, 移除 is refused, 添加功能 adds nothing however it closes', async () => {
    const { runtime } = open('/onboarding/modules')
    await heading('你的功能')
    await waitFor(() => expect(rows()).toHaveLength(4))
    const before = runtime.getState().modules.filter((module) => module.kind === 'profession').length

    await userEvent.click(screen.getByRole('button', { name: '重命名「排班」' }))
    const name = within(await screen.findByRole('dialog', { name: '重命名功能' })).getByRole('textbox', { name: '名称' })
    await userEvent.clear(name)
    await userEvent.type(name, '员工排班{Enter}')
    await waitFor(() => expect(rows()[3]).toHaveTextContent('员工排班'))

    // Any row: refused, the row stays, and there is no 撤销.
    await userEvent.click(screen.getByRole('button', { name: '移除「商品与库存」' }))
    expect(await screen.findByText('「商品与库存」不能移除，移除会影响后续流程。')).toBeInTheDocument()
    expect(rows()).toHaveLength(4)
    expect(screen.queryByRole('button', { name: '撤销' })).toBeNull()

    // Saved with Enter, closed with Escape, closed with 取消: never a new module.
    for (const close of ['{Enter}', '{Escape}', 'cancel'] as const) {
      await userEvent.click(screen.getByRole('button', { name: '添加功能' }))
      const add = within(await screen.findByRole('dialog', { name: '添加功能' }))
      await userEvent.type(add.getByRole('textbox', { name: '名称' }), close === 'cancel' ? '寄养' : `寄养${close}`)
      if (close === 'cancel') await userEvent.click(add.getByRole('button', { name: '取消' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(rows()).toHaveLength(4)
    }
    expect(runtime.getState().modules.filter((module) => module.kind === 'profession')).toHaveLength(before)
    expect(screen.queryByText(/已添加/)).toBeNull()
  })

  it('step 3 in its states: reading, a failed authorisation on the row, no account needed, the usual list', async () => {
    const loading = open('/onboarding/accounts', { search: '?preview=loading' })
    await heading('连接账号')
    expect(screen.getByText('正在读取账号…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '完成' })).toBeEnabled()
    loading.unmount()

    const failed = open('/onboarding/accounts', { search: '?preview=error' })
    expect(await screen.findByText('暂时读不到账号状态')).toBeInTheDocument()
    const wechat = failed.container.querySelector('[data-account="wechat"]') as HTMLElement
    expect(wechat).toHaveTextContent('授权失败')
    expect(within(wechat).getByRole('button', { name: '重试「微信」' })).toHaveTextContent('重试')
    failed.unmount()

    const empty = open('/onboarding/accounts', { search: '?preview=empty' })
    expect(await screen.findByText('不需要连接账号')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '完成' })).toBeEnabled()
    empty.unmount()

    const usual = open('/onboarding/accounts')
    const list = await screen.findByRole('list', { name: '店里在用的工具' })
    // The five connected accounts, Google and Slack among them; twelve more platforms under 更多 (D-59).
    expect([...list.querySelectorAll('[data-account]')].map((row) => row.getAttribute('data-account'))).toEqual([
      'calendar',
      'wechat',
      'payments',
      'google',
      'slack',
    ])
    await userEvent.click(screen.getByRole('button', { name: '更多（12）' }))
    const more = await screen.findByRole('list', { name: '更多（12）' })
    expect(within(more).getAllByRole('listitem')).toHaveLength(12)
    for (const row of more.querySelectorAll('[data-account]')) expect(row).toHaveAttribute('data-status', 'disconnected')
    // 连接 on any of them: a simulated connection, and it says so.
    await userEvent.click(within(more).getByRole('button', { name: '连接「美团」' }))
    const dialog = await screen.findByRole('dialog', { name: '连接「美团」' })
    expect(dialog).toHaveTextContent('原型：模拟授权')
    await userEvent.click(within(dialog).getByRole('button', { name: '模拟连接' }))
    await waitFor(() => expect(usual.container.querySelector('[data-account="meituan"]')).toHaveTextContent('已连接'))
    expect(await axe(usual.container)).toHaveNoViolations()
    const calendar = usual.container.querySelector('[data-account="calendar"]') as HTMLElement
    expect(calendar).toHaveTextContent('已连接')
    // The modules it feeds, by name.
    expect(within(calendar).getByRole('list', { name: '用于' })).toHaveTextContent('预约')
  })

  // D-66 as amended 2026-11-30 (owner: "这一步的引导怎么没有来", "后面的引导都没了"): the step was held only
  // in memory, so a reload in the middle of onboarding ended the tour without a word.
  it('the tour keeps its place for the tab: a reload on an onboarding page picks it up on that page', async () => {
    setMediaQuery('(prefers-reduced-motion: reduce)', true)
    const first = open('/onboarding/welcome')
    await closeWelcome()
    await waitFor(() => expect(window.sessionStorage.getItem('pa.tour')).toBe('welcome-work'))
    first.unmount()

    // 你的功能 again, the tour under way: it goes on there, its step 确认并生成, which leads on to step 3.
    window.sessionStorage.setItem('pa.tour', 'confirm')
    const again = open('/onboarding/modules')
    await heading('你的功能')
    expect(touring()).toBe('confirm')
    await userEvent.click(screen.getByRole('button', { name: '确认并生成' }))
    await waitFor(() => expect(touring()).toBe('finish'))
    again.unmount()

    // The interview starts over, and the tour with it, at its first answer.
    window.sessionStorage.setItem('pa.tour', 'answer-3')
    open('/onboarding/profession')
    await heading('先聊聊你的工作')
    await waitFor(() => expect(screen.getByRole('textbox', { name: '你的回答' })).toHaveValue(answers[0]))
    await waitFor(() => expect(touring()).toBe('answer-1'))
  })

  it.each([
    ['no place kept', null, '/onboarding/modules'],
    ['a place on the shell', 'shell-base', '/onboarding/modules'],
    ['a step no longer in the tour', 'step-2', '/onboarding/modules'],
    ['re-entry from settings', 'confirm', '/onboarding/modules?from=settings'],
  ])('a reload does not start the tour with %s', async (_, kept, path) => {
    if (kept) window.sessionStorage.setItem('pa.tour', kept)
    open(path)
    await heading('你的功能')
    await waitFor(() => expect(rows()).toHaveLength(4))
    expect(touring()).toBeNull()
  })
})

describe('onboarding, re-entry from settings (B-15)', () => {
  it('opens step 1 with 取消, which returns to settings.profession', async () => {
    const { router } = open(reentryPath, { search: '?scene=s2' })
    await heading('先聊聊你的工作')
    expect(screen.getByText('第 3 步，共 5 步')).toBeInTheDocument()
    // Re-entry starts at the interview: no welcome, no brand step, and 取消 instead of a way back (D-57 amended).
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: /上一步/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '取消' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/profession'))
  })

  it('finishing step 2 applies the set and returns; a module added there renders the stub pattern', async () => {
    const { router, runtime } = open(reentryPath, { search: '?scene=s2' })
    await interview()
    await userEvent.click(nextButton()!)
    await heading('你的功能')
    expect(router.state.location.search).toBe('?from=settings')

    // Re-entry edits her real set (D-58 holds for the first run only): remove, then undo from the toast.
    await waitFor(() => expect(rows()).toHaveLength(4))
    await userEvent.click(screen.getByRole('button', { name: '移除「商品与库存」' }))
    await waitFor(() => expect(rows()).toHaveLength(3))
    await userEvent.click(await screen.findByRole('button', { name: '撤销' }))
    await waitFor(() => expect(rows()).toHaveLength(4))
    expect(rows()[2]).toHaveTextContent('商品与库存')

    await userEvent.click(await screen.findByRole('button', { name: '添加功能' }))
    const add = within(await screen.findByRole('dialog', { name: '添加功能' }))
    expect(add.queryByText('这只是演示，填写的内容不会真的添加功能。')).toBeNull()
    await userEvent.type(add.getByRole('textbox', { name: '名称' }), '寄养{Enter}')
    await waitFor(() => expect(rows()).toHaveLength(5))

    // Every account the set draws on is connected: step 3 is skipped.
    await userEvent.click(screen.getByRole('button', { name: '确认并生成' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/profession'))
    const added = runtime.getState().modules.find((module) => module.custom)
    expect(added?.name['zh-CN']).toBe('寄养')

    // The module she added has no page builder: the stub pattern, in the frame.
    await act(() => router.navigate(`/m/${added?.id}`))
    await heading('寄养')
    expect(await screen.findByText('这个功能还没有内容')).toBeInTheDocument()
  })

  it('the ⋯ button at the corner holds the language (D-54), and no appearance (D-72); the language switches the step in place', async () => {
    const { router } = open('/onboarding/profession')
    await heading('先聊聊你的工作')
    // Neither is in the top bar any more.
    expect(screen.queryByRole('combobox', { name: '语言' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '语言' }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('group', { name: '语言' })).toBeInTheDocument()
    expect(within(menu).getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual(['简体中文', 'English'])
    expect(within(menu).queryByRole('group', { name: '外观' })).toBeNull()
    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'English' }))
    await heading('Tell me about your work')
    expect(screen.getByText('Step 3 of 5')).toBeInTheDocument()
    expect(screen.getByText('Hello — let me get to know your work first. What do you do?')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/onboarding/profession')
  })

  // D-57 as amended 2026-11-29 (owner: "这一步里有两个返回上一步，只保留右下角的返回上一步，其他onboarding流程也一样").
  it('outside the tour, 返回上一步 at the corner is every step\'s one way back; the steps draw no 上一步 of their own', async () => {
    const { router } = open('/onboarding/accounts')
    const backs = () => screen.queryAllByRole('button', { name: /上一步/, hidden: true })
    const walk: Array<[string, string]> = [
      ['连接账号', '/onboarding/modules'],
      ['你的功能', '/onboarding/profession'],
      ['先聊聊你的工作', '/onboarding/brand'],
      ['让它看起来像你的店', '/onboarding/welcome'],
    ]
    for (const [title, before] of walk) {
      await heading(title)
      expect(backs()).toHaveLength(1)
      expect(backs()[0]).toHaveAccessibleName('返回上一步')
      await userEvent.click(backs()[0])
      await waitFor(() => expect(router.state.location.pathname).toBe(before))
    }
    // The first step has none (its welcome dialog opens over it in a first run, hiding the page from a reader).
    await screen.findByRole('heading', { level: 1, name: '你好，我是你的 AI 助手', hidden: true })
    expect(backs()).toHaveLength(0)
    expect(touring()).toBeNull()
  })

  it('re-entry keeps its mark going back: from step 3 to step 2, from step 2 to the interview, which has only 取消', async () => {
    const { router } = open('/onboarding/accounts?from=settings')
    await heading('连接账号')
    await userEvent.click(screen.getByRole('button', { name: '返回上一步' }))
    await heading('你的功能')
    expect(router.state.location.search).toBe('?from=settings')
    expect(screen.getAllByRole('button', { name: /上一步/ })).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: '返回上一步' }))
    await heading('先聊聊你的工作')
    expect(`${router.state.location.pathname}${router.state.location.search}`).toBe(reentryPath)
    expect(screen.queryByRole('button', { name: /上一步/ })).toBeNull()
    expect(screen.getByRole('button', { name: '取消' })).toBeInTheDocument()
  })

  // D-66 as amended 2026-11-29 (owner: "选择颜色不需要显示单选按钮，只要显示选中态就好了").
  it('the colours are cards with no radio circle: the chosen one tinted and ticked, still one radio group', async () => {
    const { container } = open('/onboarding/brand')
    await heading('让它看起来像你的店')
    const group = screen.getByRole('radiogroup', { name: '店铺颜色' })
    const radios = within(group).getAllByRole('radio')
    expect(radios).toHaveLength(9)
    // The kit's radio is there for the keys and a reader, out of sight; the card carries the look.
    for (const radio of radios) expect(radio.parentElement).toHaveClass('sr-only')
    const ticks = () => [...group.querySelectorAll('[data-radio-check]')]
    expect(ticks()).toHaveLength(9)
    for (const tick of ticks()) {
      expect(tick).toHaveAttribute('aria-hidden', 'true')
      expect(tick).toHaveClass('invisible', 'group-has-data-checked/field-label:visible')
    }
    expect(screen.getByRole('radio', { name: '默认' })).toBeChecked()
    await userEvent.click(screen.getByText('青'))
    expect(screen.getByRole('radio', { name: '青' })).toBeChecked()
    expect(screen.getByRole('radio', { name: '默认' })).not.toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-brand', 'cyan')
    await userEvent.keyboard('{ArrowLeft}')
    expect(screen.getByRole('radio', { name: '绿' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-brand', 'green')
    expect(await axe(container)).toHaveNoViolations()
  })

  // D-54 as amended 2026-11-29 (owner: "点击右下角fab，点击其他地方要能自动关掉fab弹窗，不要阻挡其他点击").
  it('the ⋯ menu closes on a press outside it, and the press still reaches what it landed on', async () => {
    const { runtime } = open('/onboarding/brand')
    await heading('让它看起来像你的店')
    await userEvent.click(screen.getByRole('button', { name: '语言' }))
    expect(await screen.findByRole('menu')).toBeInTheDocument()
    // Not modal: the page is not hidden from a reader while it is open.
    expect(screen.getByRole('button', { name: '选择文件' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '选择文件' }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(runtime.getState().brand.logo).toBe(true)
    // The button itself still toggles it, and a choice in it still counts.
    await userEvent.click(screen.getByRole('button', { name: '语言' }))
    await userEvent.click(within(await screen.findByRole('menu')).getByRole('menuitemradio', { name: 'English' }))
    await heading('Make it look like your shop')
  })

  it('in the tour, a press outside the ⋯ menu closes it too, and the lock still holds what it holds', async () => {
    setMediaQuery('(prefers-reduced-motion: reduce)', true)
    const { router } = open('/onboarding/welcome')
    await closeWelcome()
    await heading('你好，我是你的 AI 助手')
    await userEvent.click(screen.getByRole('button', { name: '语言' }))
    expect(await screen.findByRole('menu')).toBeInTheDocument()
    // Off the target: the menu closes, and the lock stops the press (个人生活 would be refused anyway; the heading is plain).
    await userEvent.click(screen.getByRole('heading', { level: 1, name: '你好，我是你的 AI 助手' }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(touring()).toBe('welcome-work')
    // On the target: the menu closes and the press goes through — 工作 leads on, and the tour with it.
    await userEvent.click(screen.getByRole('button', { name: '语言' }))
    expect(await screen.findByRole('menu')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^工作/ }))
    await heading('让它看起来像你的店')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(router.state.location.pathname).toBe('/onboarding/brand')
    await waitFor(() => expect(touring()).toBe('brand-upload'))
  })

  it('the guided tour (D-57): only 发送, 返回上一步 and the ⋯ button respond; 返回上一步 plays the step again', async () => {
    setMediaQuery('(prefers-reduced-motion: reduce)', true)
    open('/onboarding/welcome')
    // No 返回上一步 before the tour starts.
    expect(screen.queryByRole('button', { name: '返回上一步' })).toBeNull()
    await throughStart()
    const box = () => screen.getByRole('textbox', { name: '你的回答' })
    await waitFor(() => expect(box()).toHaveValue(answers[0]))

    // The lock: typing into the field does nothing — only the target, 返回上一步 and the ⋯ button respond.
    await userEvent.type(box(), '好')
    expect(box()).toHaveValue(answers[0])
    await userEvent.click(screen.getByRole('button', { name: '语言' }))
    expect(await screen.findByRole('menu')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    // 发送 is the target: it goes through, and the tour moves on to the next answer.
    await userEvent.click(screen.getByRole('button', { name: '发送' }))
    await waitFor(() => expect(box()).toHaveValue(answers[1]))
    expect(screen.getByText(answers[0])).toBeInTheDocument()

    // 返回上一步: the first answer is unsent and types itself in again.
    await userEvent.click(screen.getByRole('button', { name: '返回上一步' }))
    await waitFor(() => expect(box()).toHaveValue(answers[0]))
    expect(within(screen.getByRole('log', { name: '职业访谈' })).queryByText(answers[0])).toBeNull()

    // From the first answer, back across to the brand step (D-66), each tip putting the step back as it found it:
    // 下一步 (the logo up, her colour kept), the colours (back to 默认), 选择文件 (no logo yet).
    const back = () => userEvent.click(screen.getByRole('button', { name: '返回上一步' }))
    await back()
    await heading('让它看起来像你的店')
    expect(screen.getByRole('radio', { name: '橙' })).toBeChecked()
    expect(screen.getByRole('img', { name: '店铺 logo' })).toBeInTheDocument()
    await back()
    await waitFor(() => expect(screen.getByRole('radio', { name: '默认' })).toBeChecked())
    expect(document.documentElement).not.toHaveAttribute('data-brand')
    await back()
    expect(await screen.findByRole('button', { name: '选择文件' })).toBeInTheDocument()
    // Then 工作 on the welcome step; from there, the welcome dialog opens again.
    await back()
    await heading('你好，我是你的 AI 助手')
    await back()
    expect(await screen.findByRole('dialog', { name: '欢迎体验 Personal Agent' })).toBeInTheDocument()
  })

  it('the start of the tour (D-66): 工作, then 选择文件, a colour and 下一步, each in turn; 个人生活 never responds', async () => {
    const { router, runtime } = open('/onboarding/welcome')
    await closeWelcome()
    await heading('你好，我是你的 AI 助手')
    // Under the lock, only 工作 responds; 个人生活 is disabled anyway.
    await userEvent.click(screen.getByRole('button', { name: /^个人生活/ }))
    expect(router.state.location.pathname).toBe('/onboarding/welcome')
    await userEvent.click(screen.getByRole('button', { name: /^工作/ }))
    await heading('让它看起来像你的店')
    // Before the upload, a colour and 下一步 wait.
    await userEvent.click(screen.getByRole('radio', { name: '绿' }))
    expect(screen.getByRole('radio', { name: '默认' })).toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: '下一步' }))
    expect(router.state.location.pathname).toBe('/onboarding/brand')
    await userEvent.click(screen.getByRole('button', { name: '选择文件' }))
    // A colour picked by its label: the tour moves on once, to 下一步 — the click the label forwards to its
    // radio does not skip it (UI-PITFALLS).
    await userEvent.click(await screen.findByText('绿'))
    expect(screen.getByRole('radio', { name: '绿' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-brand', 'green')
    // With the tip on 下一步 the colours stay hers to try (D-66 as amended 2026-11-29): another colour by its
    // label, one by its radio, one by the arrow key — each re-themes the app, and none moves the tour.
    await userEvent.click(screen.getByText('橙'))
    expect(screen.getByRole('radio', { name: '橙' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-brand', 'orange')
    await userEvent.click(screen.getByRole('radio', { name: '蓝' }))
    expect(screen.getByRole('radio', { name: '蓝' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-brand', 'blue')
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: '紫' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-brand', 'purple')
    // Outside the colours the lock holds: 选择文件 is gone (the logo is up), and the preview is inert.
    expect(screen.queryByRole('button', { name: '选择文件' })).not.toBeInTheDocument()
    // The tour is still on 下一步 (jsdom lays nothing out, so no tip is drawn): it goes through.
    await userEvent.click(screen.getByRole('button', { name: '下一步' }))
    await heading('先聊聊你的工作')
    expect(runtime.getState().brand.palette).toBe('purple')
  })

  it('the guided tour on steps 2 and 3 (D-58, D-59): 确认并生成, then 完成; 移除 and 添加功能 answer only when tried; 返回上一步 crosses back a page', async () => {
    const { router } = open('/onboarding/welcome')
    await throughStart()
    await interview()
    await userEvent.click(nextButton()!)
    await heading('你的功能')
    await waitFor(() => expect(rows()).toHaveLength(4))
    const dialog = () => screen.queryByRole('dialog')

    // The lock: 重命名 does nothing.
    await userEvent.click(screen.getByRole('button', { name: '重命名「排班」' }))
    expect(dialog()).toBeNull()

    // 移除 and 添加功能 are free under the lock, and the tour does not move on with them:
    // 移除 (any row) is refused; 添加功能's dialog is usable — she can type, and close it — and adds nothing.
    await userEvent.click(screen.getByRole('button', { name: '移除「排班」' }))
    expect(await screen.findByText('「排班」不能移除，移除会影响后续流程。')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '添加功能' }))
    const add = within(await screen.findByRole('dialog', { name: '添加功能' }))
    await userEvent.type(add.getByRole('textbox', { name: '名称' }), '寄养')
    expect(add.getByRole('textbox', { name: '名称' })).toHaveValue('寄养')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(dialog()).toBeNull())
    expect(rows()).toHaveLength(4)
    expect(router.state.location.pathname).toBe('/onboarding/modules')

    // 返回上一步 from 确认并生成 goes back across to step 1's 下一步, which leads on again.
    await userEvent.click(screen.getByRole('button', { name: '返回上一步' }))
    await heading('先聊聊你的工作')
    await waitFor(() => expect(nextButton()).toBeInTheDocument())
    await userEvent.click(nextButton()!)
    await heading('你的功能')
    await waitFor(() => expect(rows()).toHaveLength(4))

    // 确认并生成 leads on to step 3, where the tour points at 完成 (D-59): 更多 waits.
    await userEvent.click(screen.getByRole('button', { name: '确认并生成' }))
    await heading('连接账号')
    await userEvent.click(await screen.findByRole('button', { name: '更多（12）' }))
    expect(screen.queryByRole('list', { name: '更多（12）' })).toBeNull()

    // 返回上一步 crosses back to 确认并生成, which leads to step 3 again.
    await userEvent.click(screen.getByRole('button', { name: '返回上一步' }))
    await heading('你的功能')
    await userEvent.click(screen.getByRole('button', { name: '确认并生成' }))
    await heading('连接账号')

    // 完成 leaves onboarding; the tour goes on over the shell (D-60): its 返回上一步 is now at the header's end (D-71), the corner one gone.
    await userEvent.click(screen.getByRole('button', { name: '完成' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/notifications'))
    expect(screen.getAllByRole('button', { name: '返回上一步' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: '返回上一步' }).closest('[data-shell-back]')).not.toBeNull()
  })

  it('the guided tour over the shell (D-60, D-63): 基础, 我的店, the chat box, 通知 with 继续, 功能设置, the conversation that groups 通知, the research filed under a topic (D-64), 预约 and the confirmations it sends on 接受 (D-65), and 完成 on its last step ends it (D-69)', async () => {
    const { router, runtime } = open('/onboarding/welcome')
    await throughStart()
    await interview()
    await userEvent.click(nextButton()!)
    await heading('你的功能')
    await waitFor(() => expect(rows()).toHaveLength(4))
    await userEvent.click(screen.getByRole('button', { name: '确认并生成' }))
    await heading('连接账号')
    await userEvent.click(screen.getByRole('button', { name: '完成' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/notifications'))
    // jsdom lays nothing out, and a tip is drawn only at a target with a size: give every element one.
    const layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(16, 16, 160, 40))
    onTestFinished(() => layout.mockRestore())

    // Which parts of the shell are held away (inert) — every part the step does not keep sharp. Only the
    // first five steps blur them too (D-60 as amended 2026-11-30): `blur` says whether they are blurred.
    const regions = {
      sidebar: () => document.querySelector<HTMLElement>('[data-slot="sidebar-inner"]'),
      header: () => document.querySelector<HTMLElement>('[data-shell-header]'),
      main: () => document.querySelector<HTMLElement>('main#main'),
      chat: () => document.querySelector<HTMLElement>('[data-shell-bar]'),
    }
    const away = () => {
      const held = Object.entries(regions).filter(([, find]) => find()?.inert === true)
      for (const [region, find] of held) expect(find()?.hasAttribute('data-guide-away'), region).toBe(true)
      return held.map(([region]) => region)
    }
    const blur = () => Object.values(regions).some((find) => find()?.hasAttribute('data-guide-blurred'))
    // The guide's own live region: what the tip says.
    const live = () => document.querySelector<HTMLElement>('[data-guide-said]')
    const proceed = () => screen.getByRole('button', { name: '继续' })

    // 基础: the sidebar sharp, the rest blurred; 继续 has the focus and the guide's words as its description.
    await waitFor(() => expect(proceed()).toHaveFocus())
    expect(away()).toEqual(['header', 'main', 'chat'])
    expect(blur()).toBe(true)
    expect(live()).toHaveTextContent(/「基础」是人人都有的功能/)
    expect(proceed()).toHaveAccessibleDescription(/「基础」是人人都有的功能/)
    // The lock: a link in the sharp sidebar, Enter on it, a key — nothing responds but 继续.
    await userEvent.click(screen.getByRole('link', { name: '预约' }))
    expect(router.state.location.pathname).toBe('/m/notifications')
    expect(away()).toEqual(['header', 'main', 'chat'])

    // 返回上一步 at the header's end (D-71; it was 返回 in the tip, D-60): from the first shell step back across to
    // 完成 on step 3, which leads on again. It is outside every region held away, and the tip holds only 继续.
    const back = () => screen.getByRole('button', { name: '返回上一步' })
    expect(back().closest('[data-shell-back]')).not.toBeNull()
    expect(back().closest('[inert]')).toBeNull()
    // Never with 重新体验, which stands there only once the tour is over (D-74).
    expect(screen.queryByRole('button', { name: '重新体验' })).toBeNull()
    expect(within(document.querySelector<HTMLElement>('[data-guide-tip]')!).getAllByRole('button').map((button) => button.textContent)).toEqual(['继续'])
    await userEvent.click(back())
    await heading('连接账号')
    expect(router.state.location.pathname).toBe('/onboarding/accounts')
    expect(away()).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: '完成' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/notifications'))
    await waitFor(() => expect(live()).toHaveTextContent(/「基础」是人人都有的功能/))

    // 我的店, then the chat box (the sidebar and the chat sharp), then 通知's content.
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent(/「我的店」里是你刚确认的功能/))
    expect(away()).toEqual(['header', 'main', 'chat'])
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent(/每个页面底部都有对话框/))
    expect(away()).toEqual(['header', 'main'])
    // 返回 plays 我的店 again, its blur restored.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent(/「我的店」里是你刚确认的功能/))
    expect(away()).toEqual(['header', 'main', 'chat'])
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent(/每个页面底部都有对话框/))
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent(/「通知」汇总各个功能/))
    expect(away()).toEqual(['sidebar', 'header', 'chat'])
    await userEvent.click(proceed())

    // 功能设置: the header sharp; no 继续 — 功能设置 itself is the way on, and it opens its window.
    await waitFor(() => expect(live()).toHaveTextContent(/点「功能设置」/))
    expect(away()).toEqual(['sidebar', 'main', 'chat'])
    expect(blur()).toBe(true)
    expect(screen.queryByRole('button', { name: '继续' })).toBeNull()
    // 返回 is there too: back to the content, then on again.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent(/「通知」汇总各个功能/))
    expect(away()).toEqual(['sidebar', 'header', 'chat'])
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent(/点「功能设置」/))
    await userEvent.click(screen.getByRole('button', { name: '功能设置' }))
    const settings = await screen.findByRole('dialog', { name: '功能设置' })

    // In the window (D-63) the tip is on its workflow, with 返回 and 继续; the whole shell is held away behind
    // the window, not blurred (D-60 as amended 2026-11-30), and the lock is on — the window's close button and Escape do nothing.
    await waitFor(() => expect(away()).toEqual(['sidebar', 'header', 'main', 'chat']))
    expect(blur()).toBe(false)
    await waitFor(() => expect(live()).toHaveTextContent(/这是「通知」背后的流程/))
    expect(proceed()).toBeInTheDocument()
    await userEvent.click(within(settings).getByRole('button', { name: '关闭' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: '功能设置' })).toBeInTheDocument()

    // … but for the window's workflow canvas (D-60 as amended 2026-11-29): a press on it, and that press's
    // release wherever it lands, reach the page — the library pans on them — while a click or a key on it
    // stays stopped; its zoom buttons take everything. The rest of the window stays locked.
    const view = settings.querySelector<HTMLElement>('[data-slot="workflow-canvas-view"]')!
    const zoom = settings.querySelector<HTMLElement>('[data-slot="workflow-canvas-zoom"]')!
    const close = within(settings).getByRole('button', { name: '关闭' })
    const seen: string[] = []
    const note = (where: string) => (event: Event) => seen.push(`${where} ${event.type}`)
    for (const type of ['mousedown', 'mouseup', 'click', 'keydown']) {
      view.addEventListener(type, note('canvas'))
      zoom.addEventListener(type, note('zoom'))
      close.addEventListener(type, note('close'))
      document.body.addEventListener(type, note('page'))
    }
    const press = (element: HTMLElement, type: string) =>
      element.dispatchEvent(type === 'keydown' ? new KeyboardEvent(type, { key: 'Enter', bubbles: true }) : new MouseEvent(type, { bubbles: true }))
    press(close, 'mouseup')
    for (const type of ['mousedown', 'click', 'keydown']) press(view, type)
    press(close, 'mouseup')
    for (const type of ['mousedown', 'click', 'keydown']) press(close, type)
    press(within(zoom).getByRole('button', { name: '放大' }), 'click')
    expect(seen).toEqual([
      // A release with no press before it is stopped; the canvas's press goes through, its click and key do not.
      'canvas mousedown',
      'page mousedown',
      // The release of that press, let go over 关闭, reaches the page (and 关闭's own `mouseup`, which does nothing).
      'close mouseup',
      'page mouseup',
      // 关闭 itself stays locked; the zoom button's click goes through.
      'zoom click',
      'page click',
    ])

    // 继续 (D-63): the suggestion in the chat bar, which is sharp now; the rest stays blurred.
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent('点这条建议，让 AI 把同类通知放在一起。'))
    expect(away()).toEqual(['sidebar', 'header', 'main'])
    const bar = document.querySelector<HTMLElement>('[data-shell-bar]')!
    const field = within(bar).getByRole('textbox')
    const send = () => within(bar).getByRole('button', { name: '发送' })
    await userEvent.click(within(bar).getByRole('button', { name: '把同类型通知放在一起' }))
    // Once the AI has asked, her answer types itself in, and the tip points at 发送.
    await waitFor(() => expect(field).toHaveValue('对，按功能分。'))
    await waitFor(() => expect(live()).toHaveTextContent('点「发送」'))
    // 返回: the suggestion again — no conversation, the field empty.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent('让 AI 把同类通知'))
    expect(field).toHaveValue('')
    expect(runtime.getState().conversations.filter((conversation) => conversation.topicId === 'notice-groups')).toEqual([])
    await userEvent.click(within(bar).getByRole('button', { name: '把同类型通知放在一起' }))
    await waitFor(() => expect(field).toHaveValue('对，按功能分。'))
    await waitFor(() => expect(live()).toHaveTextContent('点「发送」'))
    await userEvent.click(send())
    await waitFor(() => expect(field).toHaveValue('就这样排，待我确认的单独放最上面。'))
    await waitFor(() => expect(live()).toHaveTextContent('点「发送」'))
    await userEvent.click(send())
    // The AI says what it will change and proposes it; 接受 builds version 2 on the canvas.
    await waitFor(() => expect(live()).toHaveTextContent('点「接受」，保存新流程'))
    const notices = () => runtime.getState().workflows.find((workflow) => workflow.moduleId === 'notifications')!
    expect(notices().proposed).toBeDefined()
    await userEvent.click(within(bar).getByRole('button', { name: '接受' }))
    expect(notices().current).toBe(2)
    // Busy while it builds: no tip until it is done.
    await waitFor(() => expect(settings.querySelector('[data-slot="workflow-canvas-view"]')).toHaveAttribute('aria-busy', 'true'))
    expect(document.querySelector('[data-guide-tip]')).toBeNull()
    await waitFor(() => expect(live()).toHaveTextContent(/流程更新为第 2 版/), { timeout: 6000 })
    expect(away()).toEqual(['sidebar', 'header', 'main', 'chat'])
    // 返回: version 1 again, the change waiting for 接受.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent('点「接受」，保存新流程'))
    expect(notices().current).toBe(1)
    await userEvent.click(within(bar).getByRole('button', { name: '接受' }))
    await waitFor(() => expect(live()).toHaveTextContent(/流程更新为第 2 版/), { timeout: 6000 })
    await userEvent.click(proceed())

    // 关闭, then the new 通知 page, grouped by feature; the tip compares it with the old one.
    await waitFor(() => expect(live()).toHaveTextContent('关闭窗口，看看新的通知页面'))
    await userEvent.click(within(screen.getByRole('dialog', { name: '功能设置' })).getByRole('button', { name: '关闭' }))
    await waitFor(() => expect(live()).toHaveTextContent(/这是新的通知页/))
    expect(screen.queryByRole('dialog', { name: '功能设置' })).toBeNull()
    expect(away()).toEqual(['sidebar', 'header', 'chat'])
    expect(blur()).toBe(false)
    expect([...document.querySelectorAll('main [data-block-key^="important-"]')].map((block) => block.getAttribute('data-block-key'))).toEqual([
      'important-profession.appointments',
      'important-profession.inventory',
      'important-profession.clients',
      'important-profession.shifts',
      'important-mail',
    ])
    // 返回 opens the window again on 关闭.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent('关闭窗口'))
    expect(screen.getByRole('dialog', { name: '功能设置' })).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog', { name: '功能设置' })).getByRole('button', { name: '关闭' }))
    await waitFor(() => expect(live()).toHaveTextContent(/这是新的通知页/))
    await userEvent.click(proceed())

    // Topics (D-64): the research types itself into the bar — the panel closed, a conversation of its own —
    // and the tip points at 发送; the bar is sharp.
    const research = '帮我调研现在市场上最流行的低敏香波'
    await waitFor(() => expect(field).toHaveValue(research))
    await waitFor(() => expect(live()).toHaveTextContent(/AI 还能帮你做调研/))
    expect(away()).toEqual(['sidebar', 'header', 'main'])
    expect(blur()).toBe(false)
    expect(bar.querySelector('[data-chat-panel]')).toBeNull()
    // 返回: the new 通知 page again, the field empty; then on again.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent(/这是新的通知页/))
    expect(field).toHaveValue('')
    await userEvent.click(proceed())
    await waitFor(() => expect(field).toHaveValue(research))
    await waitFor(() => expect(live()).toHaveTextContent(/AI 还能帮你做调研/))
    await userEvent.click(send())
    // The short answer in the panel; once it is whole, 全屏.
    await waitFor(() => expect(live()).toHaveTextContent(/点「全屏」/))
    const researchConversation = () => runtime.getState().conversations.filter((conversation) => conversation.topicId === 'shampoo-research')
    expect(researchConversation()).toHaveLength(1)
    expect(within(bar).getByRole('group', { name: '关于：通知' })).toHaveTextContent(/我在全屏的对话里一步步做给你看/)
    // 返回: no research yet, her words typed in again.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent(/AI 还能帮你做调研/))
    expect(researchConversation()).toEqual([])
    await waitFor(() => expect(field).toHaveValue(research))
    await userEvent.click(send())
    await waitFor(() => expect(live()).toHaveTextContent(/点「全屏」/))
    await userEvent.click(within(bar).getByRole('button', { name: '全屏' }))

    // The dedicated chat: the research plays with no tip, the page sharp; 话题 once it is complete.
    const thread = `/chat/${researchConversation()[0].id}`
    await waitFor(() => expect(router.state.location.pathname).toBe(thread))
    await waitFor(() => expect(live()).toHaveTextContent(/调研完成了/))
    expect(away()).toEqual(['sidebar', 'header', 'chat'])
    expect(blur()).toBe(false)
    const log = () => within(screen.getByRole('main')).getByRole('log')
    expect(within(log()).getByRole('table', { name: /^热门低敏香波对比/ })).toBeInTheDocument()
    expect(within(log()).getByRole('table', { name: /^给店里的建议/ })).toBeInTheDocument()
    // 返回: back on 通知 with the panel and its 全屏, the research not yet begun; 全屏 plays it again.
    await userEvent.click(back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/notifications'))
    await waitFor(() => expect(live()).toHaveTextContent(/点「全屏」/))
    expect(researchConversation()[0].messages).toHaveLength(2)
    await userEvent.click(within(bar).getByRole('button', { name: '全屏' }))
    await waitFor(() => expect(live()).toHaveTextContent(/调研完成了/))
    expect(router.state.location.pathname).toBe(thread)
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: '话题：低敏香波调研' }))

    // The topic page: the tip on the sidebar's 话题, now current, with 返回 and 继续; nothing blurred.
    await waitFor(() => expect(router.state.location.pathname).toBe('/topics/shampoo-research'))
    await waitFor(() => expect(live()).toHaveTextContent(/你现在在「话题」里/))
    expect(away()).toEqual([])
    const topicsEntry = document.querySelector('[data-guide="sidebar-base"] a[href="/topics"]')
    expect(document.querySelector('body:has([data-guide="topic-summary"]) [data-guide="sidebar-base"] a[href="/topics"]')).toBe(topicsEntry)
    expect(topicsEntry).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText(/AI 建议补货时优先考虑「绒舒燕麦低敏香波」/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /继续对话/ })).toHaveAttribute('href', thread)
    // 返回: the dedicated chat, the research complete — played once, not again.
    await userEvent.click(back())
    await waitFor(() => expect(router.state.location.pathname).toBe(thread))
    await waitFor(() => expect(live()).toHaveTextContent(/调研完成了/))
    expect(researchConversation()[0].messages).toHaveLength(3)
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: '话题：低敏香波调研' }))
    await waitFor(() => expect(live()).toHaveTextContent(/你现在在「话题」里/))
    await userEvent.click(proceed())

    // 预约 (D-65): from the topic page, 预约 in the sidebar; the rest locked — 继续对话 leads nowhere.
    await waitFor(() => expect(live()).toHaveTextContent(/点侧边栏里的「预约」/))
    expect(away()).toEqual(['header', 'main', 'chat'])
    expect(blur()).toBe(false)
    await userEvent.click(screen.getByRole('link', { name: /继续对话/ }))
    expect(router.state.location.pathname).toBe('/topics/shampoo-research')
    // 返回: the topic page's summary again.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent(/你现在在「话题」里/))
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent(/点侧边栏里的「预约」/))
    await userEvent.click(document.querySelector<HTMLElement>('[data-guide="sidebar-shop"] a[href="/m/profession.appointments"]')!)
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/profession.appointments'))

    // The 预约 page explained, with 继续; then the suggestion, the bar sharp.
    await waitFor(() => expect(live()).toHaveTextContent(/未来 7 天的预约按美容师排开/))
    expect(away()).toEqual(['sidebar', 'header', 'chat'])
    await userEvent.click(proceed())
    await waitFor(() => expect(live()).toHaveTextContent(/让 AI 查明天的预约/))
    expect(away()).toEqual(['sidebar', 'header', 'main'])
    expect(blur()).toBe(false)
    const suggestion = () => within(bar).getByRole('button', { name: '明天有哪些预约？帮我给顾客发确认。' })
    const confirmations = () => runtime.getState().conversations.filter((conversation) => conversation.topicId === 'confirmations')
    await userEvent.click(suggestion())
    // Drafted, not sent: 接受 is what sends.
    await waitFor(() => expect(live()).toHaveTextContent(/点「接受」才会发送/))
    expect(within(bar).getByRole('group', { name: '关于：预约' })).toHaveTextContent(/主题：明天 10:00 雪球的洗护预约确认/)
    expect(confirmations()[0].sent).toBeUndefined()
    // 返回: the suggestion again, and no conversation yet.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent(/让 AI 查明天的预约/))
    expect(confirmations()).toEqual([])
    await userEvent.click(suggestion())
    await waitFor(() => expect(live()).toHaveTextContent(/点「接受」才会发送/))
    await userEvent.click(within(bar).getByRole('button', { name: '接受' }))

    // Sent: the AI says so; then 设为长期.
    await waitFor(() => expect(live()).toHaveTextContent(/点「设为长期」/))
    expect(confirmations()[0].sent).toHaveLength(4)
    expect(within(bar).getByRole('group', { name: '关于：预约' })).toHaveTextContent(/已发送 4 封确认邮件/)
    await userEvent.click(within(bar).getByRole('switch', { name: '设为长期' }))
    await waitFor(() => expect(live()).toHaveTextContent(/点「创建」/))
    // 返回: the switch is shut again, and 设为长期 plays again.
    await userEvent.click(back())
    await waitFor(() => expect(live()).toHaveTextContent(/点「设为长期」/))
    expect(within(bar).queryByRole('button', { name: '创建' })).toBeNull()
    await userEvent.click(within(bar).getByRole('switch', { name: '设为长期' }))
    await waitFor(() => expect(live()).toHaveTextContent(/点「创建」/))
    await userEvent.click(within(bar).getByRole('button', { name: '创建' }))

    // 预约确认's page, not its workflow: the emails just sent, each 待确认, and the tip on them.
    const confirmationsPath = '/m/profession.appointments.sub.confirmations'
    await waitFor(() => expect(router.state.location.pathname).toBe(confirmationsPath))
    await waitFor(() => expect(live()).toHaveTextContent(/这是新建的「预约确认」/))
    expect(away()).toEqual(['sidebar', 'header', 'chat'])
    expect(within(screen.getByRole('main')).getAllByText('待确认').length).toBeGreaterThanOrEqual(4)
    // 返回: back on 预约 with the confirmation open, nothing created yet; 创建 again.
    await userEvent.click(back())
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/profession.appointments'))
    await waitFor(() => expect(live()).toHaveTextContent(/点「创建」/))
    expect(runtime.getState().modules.some((module) => module.id === 'profession.appointments.sub.confirmations')).toBe(false)
    await userEvent.click(within(bar).getByRole('button', { name: '创建' }))
    await waitFor(() => expect(live()).toHaveTextContent(/这是新建的「预约确认」/))

    // The last step (D-69): 完成 in place of 继续, with the focus and the guide's words as its description.
    const lastTip = document.querySelector<HTMLElement>('[data-guide-tip="confirmations-page"]')!
    const done = within(lastTip).getByRole('button', { name: '完成' })
    expect(within(lastTip).queryByRole('button', { name: '继续' })).toBeNull()
    await waitFor(() => expect(done).toHaveFocus())
    expect(done).toHaveAccessibleDescription(/这是新建的「预约确认」/)
    // 返回上一步 at the header's end on the last step too (D-71).
    expect(back().closest('[inert]')).toBeNull()
    await userEvent.click(done)

    // The owner's words, word for word, in a dialog; under it the tour is over: no tip, no lock, nothing held away.
    const end = await screen.findByRole('dialog', { name: '引导结束' })
    expect(end).toHaveAccessibleDescription(
      '感谢体验，接下来你可以自由体验。我大概使用16小时跟ai对话搭了这个原型，没有在figma上画过稿子。还是有很多逻辑并没有时间细化，ui也没什么时间优化，只能大概提供一个设想。',
    )
    expect(within(end).getByRole('button', { name: '自由体验' })).toBeInTheDocument()
    expect(document.querySelector('[data-guide-tip]')).toBeNull()
    expect(live()).toHaveTextContent('')
    await waitFor(() => expect(away()).toEqual([]))
    expect(blur()).toBe(false)
    // The tour is over: no 返回上一步 at the header's end (D-71).
    expect(screen.queryByRole('button', { name: '返回上一步' })).toBeNull()
    // Escape closes it (as do 自由体验, its close button and a press outside: TourEndDialog.test.tsx).
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // Focus lands on the page's heading (完成, which opened it, is gone), and nothing is left inert or hidden.
    await waitFor(() => expect(within(screen.getByRole('main')).getByRole('heading', { level: 1, name: '预约确认' })).toHaveFocus())
    expect(document.querySelector('[inert], [data-guide-away], #root [aria-hidden="true"]:has(main)')).toBeNull()

    // Free: a link on the page leads where it says, and the sidebar's links answer too.
    await userEvent.click(screen.getByRole('link', { name: '打开流程' }))
    await waitFor(() => expect(router.state.location.pathname).not.toBe(confirmationsPath))
    await userEvent.click(screen.getAllByRole('link', { name: '预约' })[0])
    await waitFor(() => expect(router.state.location.pathname).toBe('/m/profession.appointments'))
    expect(document.querySelector('[data-guide-tip]')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()

    // 重新体验 at the header's end, where 返回上一步 stood (D-74): the prototype from first use again — the
    // welcome over the welcome step, the shop's colour gone, the conversations and the confirmations she built
    // gone, onboarding not done; closing the welcome starts the tour again at its first step.
    const startOver = screen.getByRole('button', { name: '重新体验' })
    expect(startOver.closest('[data-shell-start-over]')).not.toBeNull()
    expect(document.documentElement).toHaveAttribute('data-brand', 'orange')
    expect(runtime.getState().conversations.length).toBeGreaterThan(0)
    await userEvent.click(startOver)
    await waitFor(() => expect(router.state.location.pathname).toBe('/onboarding/welcome'))
    expect(runtime.getState().onboarded).toBe(false)
    expect(runtime.getState().conversations).toEqual([])
    // The whole story as a first visit finds it.
    const { epoch: _restarted, ...restarted } = runtime.getState()
    const { epoch: _fresh, ...fresh } = createRuntime({ delay: 0, storage: null, search: '' }).getState()
    expect(restarted).toEqual(fresh)
    expect(document.documentElement).not.toHaveAttribute('data-brand')
    expect(touring()).toBeNull()
    await closeWelcome()
    await heading('你好，我是你的 AI 助手')
    await waitFor(() => expect(touring()).toBe('welcome-work'))
    // The whole walk, with version 2 built twice on the canvas's own pace.
  }, 90_000)

  it('lays the steps out under a top bar with the name and the step, the AI portrait slot, and the composer in the bottom bar (D-54)', async () => {
    const { container, router } = open('/onboarding/profession')
    await heading('先聊聊你的工作')
    const page = container.querySelector('[data-onboarding]')!
    expect(page).toHaveClass('surface-backdrop')
    const header = page.querySelector(':scope > [data-onboarding-header]')!
    expect(within(header as HTMLElement).getByText('Personal Agent')).toHaveClass('uppercase')
    expect(within(header as HTMLElement).getByRole('progressbar', { name: '第 3 步，共 5 步' })).toBeInTheDocument()
    expect(page.querySelector('[data-agent-avatar-slot]')).toHaveAttribute('aria-hidden', 'true')
    const bar = page.querySelector(':scope > [data-onboarding-bar]') as HTMLElement
    expect(within(bar).getByRole('textbox', { name: '你的回答' })).toBeInTheDocument()
    // Only 发送 in the bar: 继续 and its note are gone, and so is the visible key hint (D-54).
    expect(within(bar).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['发送'])
    expect(within(bar).getByRole('textbox', { name: '你的回答' })).toHaveAccessibleDescription('按 Enter 发送，按 Shift+Enter 换行。')
    expect(within(bar).getByText('按 Enter 发送，按 Shift+Enter 换行。')).toHaveClass('sr-only')
    // The label 你的回答 names the field but is not drawn; the panel is the composer's one layer (D-54).
    expect(within(bar).getByText('你的回答').closest('form')).toHaveClass('[&_label]:sr-only')

    // Step 2 has no composer: the bottom bar is empty (and hidden, so it takes no room); the slot is still there.
    await act(() => router.navigate('/onboarding/modules'))
    await heading('你的功能')
    expect(bar).toBeEmptyDOMElement()
    expect(page.querySelector('[data-agent-avatar-slot]')).toBeInTheDocument()
  })
})
