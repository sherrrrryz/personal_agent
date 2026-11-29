import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { formatDate, formatTime, translate } from '@/i18n'
import { toDate } from '@/runtime'

import { describeBlockStates, drawnItems, localesUnderTest, renderBlock } from '../list/testing'
import type { ScheduleBlockProps } from '../types'

import ScheduleBlockDemo from './ScheduleBlock.demo'
import { scheduleBlock } from './index'

// Component evidence for `block.schedule` (R-12). The container steps are CSS
// container queries, which jsdom does not lay out: here the classes that
// carry them are checked; the widths themselves were counted in a browser
// (`.orchestration/evidence/S10/`, and the matrix walks the demo's containers).

const { Component: ScheduleBlock } = scheduleBlock

/** The order the block draws slots in: by resource, then by time. */
function drawnOrder(props: ScheduleBlockProps): string[] {
  return props.resources.flatMap((resource) =>
    props.slots
      .filter((slot) => slot.resourceId === resource.id)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((slot) => slot.id),
  )
}

const columnClasses = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[data-resource]'), (column) =>
    column.className.includes('hidden @2xl:grid') ? 'from-2xl' : column.className.includes('hidden @md:grid') ? 'from-md' : 'always',
  )

describeBlockStates(scheduleBlock, {
  emptyKey: 'schedule.empty',
  emptyProps: { range: { kind: 'day', start: '2026-11-05', days: 1 }, resources: [{ id: 'a', label: 'A' }], slots: [] },
  itemIds: drawnOrder,
})

describe('block.schedule', () => {
  it('is registered under its id', () => {
    expect(scheduleBlock.id).toBe('block.schedule')
  })

  it.each(localesUnderTest)('%s: scrolls inside a named, focusable scroller', (locale) => {
    const demo = scheduleBlock.demo(locale)
    const { container } = renderBlock(locale, <ScheduleBlock props={demo.props} changes={{}} state="ready" />)
    const range = formatDate(locale, toDate(demo.props.range.start), { dateStyle: 'full' })
    const scroller = screen.getByRole('group', { name: translate(locale, 'data-blocks', 'schedule.region', { range }) })
    expect(scroller).toHaveAttribute('tabindex', '0')
    expect(scroller.className).toContain('overflow-x-auto')
    expect(scroller).toBe(container.querySelector('[data-slot="schedule-scroller"]'))
    // The range is also said in sight, above the scroller.
    expect(screen.getByText(range)).toBeVisible()
    expect(container.querySelectorAll('[data-slot="schedule-scroller"] [data-resource]')).toHaveLength(3)
  })

  it.each(localesUnderTest)('%s: each resource is a named group with its slots in order of time', (locale) => {
    const demo = scheduleBlock.demo(locale)
    renderBlock(locale, <ScheduleBlock props={demo.props} changes={{}} state="ready" />)
    for (const resource of demo.props.resources) {
      const column = screen.getByRole('group', { name: resource.label })
      const own = demo.props.slots.filter((slot) => slot.resourceId === resource.id)
      const rows = within(within(column).getByRole('list', { name: resource.label })).getAllByRole('listitem')
      expect(rows).toHaveLength(own.length)
      own.forEach((slot, index) => {
        expect(rows[index]).toHaveTextContent(slot.title)
        expect(rows[index]).toHaveTextContent(slot.meta)
        expect(rows[index]).toHaveTextContent(formatTime(locale, toDate(slot.start)))
        expect(rows[index]).toHaveTextContent(formatTime(locale, toDate(slot.end)))
      })
    }
  })

  it('three resources: the first is always drawn, its neighbour from @md, the rest from @2xl; the picker leaves at @2xl', async () => {
    const demo = scheduleBlock.demo('en')
    const { container } = renderBlock('en', <ScheduleBlock props={demo.props} changes={{}} state="ready" />)
    expect(columnClasses(container)).toEqual(['always', 'from-md', 'from-2xl'])
    const picker = container.querySelector('[data-slot="schedule-picker"]')!
    expect(picker.className).toBe('@2xl:hidden')

    // The labelled Select chooses the resource that is always drawn.
    const select = screen.getByRole('combobox', { name: translate('en', 'data-blocks', 'schedule.resource.label') })
    expect(select).toHaveTextContent(demo.props.resources[0].label)
    await userEvent.click(select)
    await userEvent.click(await screen.findByRole('option', { name: demo.props.resources[2].label }))
    await waitFor(() => expect(columnClasses(container)).toEqual(['from-2xl', 'from-md', 'always']))
    expect(select).toHaveTextContent(demo.props.resources[2].label)

    await userEvent.click(select)
    await userEvent.click(await screen.findByRole('option', { name: demo.props.resources[1].label }))
    await waitFor(() => expect(columnClasses(container)).toEqual(['from-2xl', 'always', 'from-md']))
  })

  it('two resources: both are drawn from @md, where the picker leaves; one resource: no picker', () => {
    const demo = scheduleBlock.demo('en')
    const two = { ...demo.props, resources: demo.props.resources.slice(0, 2) }
    const first = renderBlock('en', <ScheduleBlock props={two} changes={{}} state="ready" />)
    expect(columnClasses(first.container)).toEqual(['always', 'from-md'])
    expect(first.container.querySelector('[data-slot="schedule-picker"]')?.className).toBe('@md:hidden')
    first.unmount()

    const one = { ...demo.props, resources: demo.props.resources.slice(0, 1) }
    const second = renderBlock('en', <ScheduleBlock props={one} changes={{}} state="ready" />)
    expect(columnClasses(second.container)).toEqual(['always'])
    expect(second.container.querySelector('[data-slot="schedule-picker"]')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it.each(localesUnderTest)('%s, a week: every resource lists every day; a day with nothing says so', (locale) => {
    const demo = scheduleBlock.demo(locale)
    const { container } = renderBlock(locale, <ScheduleBlock props={demo.long} changes={{}} state="ready" />)
    const span = translate(locale, 'data-blocks', 'schedule.range.span', {
      start: formatDate(locale, toDate('2026-11-02')),
      end: formatDate(locale, toDate('2026-11-08')),
    })
    expect(screen.getByRole('group', { name: translate(locale, 'data-blocks', 'schedule.region', { range: span }) })).toBeInTheDocument()
    for (const column of container.querySelectorAll('[data-resource]')) {
      const days = Array.from(column.querySelectorAll('[data-day]'), (day) => day.getAttribute('data-day'))
      expect(days).toEqual(['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'])
    }
    const none = translate(locale, 'data-blocks', 'schedule.none')
    // 3 resources × 7 days = 21 cells, 14 of them hold one slot.
    expect(screen.getAllByText(none)).toHaveLength(7)
    const monday = formatDate(locale, toDate('2026-11-02'), { weekday: 'short', month: 'short', day: 'numeric' })
    // Once in the date column on the left, which is out of the accessibility tree (D-50) …
    const dayColumn = container.querySelector<HTMLElement>('[data-slot="schedule-days"]')!
    expect(dayColumn).toHaveAttribute('aria-hidden', 'true')
    expect(within(dayColumn).getAllByText(monday)).toHaveLength(1)
    // … and, out of sight, in every resource's cell, where it names the cell's list.
    expect(screen.getAllByText(monday)).toHaveLength(4)
    const firstList = within(container.querySelector<HTMLElement>('[data-resource]')!).getAllByRole('list')[0]
    expect(firstList).toHaveAccessibleName(`${demo.long.resources[0].label} ${monday}`)
  })

  it('one day is one row across the resources: every column takes the grid’s rows, a name and then a cell per day (D-46)', () => {
    const demo = scheduleBlock.demo('en')
    const week = renderBlock('en', <ScheduleBlock props={demo.long} changes={{}} state="ready" />)
    const grid = week.container.querySelector<HTMLElement>('[data-slot="schedule-grid"]')!
    // A row for the names and one per day; the columns fill in the order of the resources.
    expect(grid.style.gridTemplateRows).toBe('repeat(8, auto)')
    expect(grid.className).toContain('grid-flow-col')
    // First the date column (D-50), then the resources.
    const [dates, ...columns] = Array.from(grid.children) as HTMLElement[]
    expect(dates.dataset.slot).toBe('schedule-days')
    expect(grid.style.gridTemplateColumns).toBe('max-content')
    expect(Array.from(dates.children, (cell) => (cell as HTMLElement).dataset.day ?? 'name')).toEqual([
      'name',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
      '2026-11-08',
    ])
    expect(columns.map((column) => column.dataset.resource)).toEqual(demo.long.resources.map((resource) => resource.id))
    // Row n of the grid holds child n of every column: the same day for everyone.
    const rows = columns.map((column) => {
      expect(column.className).toContain('row-span-full')
      expect(column.className).toContain('grid-rows-subgrid')
      // A size container cannot take its rows from the grid.
      expect(column.className).not.toContain('@container')
      return Array.from(column.children, (cell) => (cell as HTMLElement).dataset.day ?? 'name')
    })
    expect(rows[0]).toEqual(['name', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'])
    expect(rows[1]).toEqual(rows[0])
    expect(rows[2]).toEqual(rows[0])
    week.unmount()

    // One day: the names share a row, the day's cells the next.
    const day = renderBlock('en', <ScheduleBlock props={demo.props} changes={{}} state="ready" />)
    const dayGrid = day.container.querySelector<HTMLElement>('[data-slot="schedule-grid"]')!
    expect(dayGrid.style.gridTemplateRows).toBe('repeat(2, auto)')
    // One day needs no date column.
    expect(dayGrid.querySelector('[data-slot="schedule-days"]')).toBeNull()
    for (const column of dayGrid.children) {
      expect(Array.from(column.children, (cell) => (cell as HTMLElement).dataset.day ?? 'name')).toEqual(['name', '2026-11-05'])
    }
  })

  it.each(localesUnderTest)('%s: today is named and its row is tinted; the header row has its own ground (D-65)', (locale) => {
    const demo = scheduleBlock.demo(locale)
    const props = { ...demo.long, range: { ...demo.long.range, today: '2026-11-03' } }
    const { container } = renderBlock(locale, <ScheduleBlock props={props} changes={{}} state="ready" />)
    const tuesday = formatDate(locale, toDate('2026-11-03'), { weekday: 'short', month: 'short', day: 'numeric' })
    const dayColumn = container.querySelector<HTMLElement>('[data-slot="schedule-days"]')!
    // The word, not the colour alone: the date column says 今天 after the date …
    const todayCell = dayColumn.querySelector<HTMLElement>('[data-day="2026-11-03"]')!
    expect(todayCell).toHaveTextContent(`${tuesday}${translate(locale, 'data-blocks', 'schedule.today')}`)
    // … and assistive technology hears it in every cell's name.
    expect(screen.getAllByText(translate(locale, 'data-blocks', 'schedule.day.today', { date: tuesday }))).toHaveLength(3)
    // Every cell of the row, and only of that row, is on the today ground.
    const tinted = Array.from(container.querySelectorAll('[data-day]')).filter((cell) => cell.className.includes('bg-today'))
    expect(tinted).toHaveLength(4)
    expect(tinted.every((cell) => cell.getAttribute('data-day') === '2026-11-03' && cell.hasAttribute('data-today'))).toBe(true)
    // The names heading the columns (and the date column's corner) share the header ground.
    for (const column of container.querySelectorAll('[data-resource], [data-slot="schedule-days"]')) {
      expect(column.firstElementChild?.className).toContain('bg-muted')
    }
  })

  it('without today in the range no row is tinted or named', () => {
    const { container } = renderBlock('zh-CN', <ScheduleBlock props={scheduleBlock.demo('zh-CN').long} changes={{}} state="ready" />)
    expect(container.querySelector('[data-today]')).toBeNull()
    expect(container.querySelector('.bg-today')).toBeNull()
  })

  it('a slot’s portrait stands in its title, decorative', () => {
    const demo = scheduleBlock.demo('zh-CN')
    const props = { ...demo.props, slots: demo.props.slots.map((slot, index) => (index === 0 ? { ...slot, avatar: '/pets/doudou.svg' } : slot)) }
    const { container } = renderBlock('zh-CN', <ScheduleBlock props={props} changes={{}} state="ready" />)
    const avatars = container.querySelectorAll('[data-slot="avatar"]')
    expect(avatars).toHaveLength(1)
    expect(avatars[0].closest('[data-slot="item-title"]')).not.toBeNull()
    expect(avatars[0].className).toContain('size-5')
  })

  it('a slot outside the range or of an unknown resource is not drawn', () => {
    const demo = scheduleBlock.demo('en')
    const stray = [
      { ...demo.props.slots[0], id: 'next-day', start: '2026-11-06T09:00', end: '2026-11-06T10:00' },
      { ...demo.props.slots[0], id: 'nobody', resourceId: 'nobody' },
    ]
    const { container } = renderBlock(
      'en',
      <ScheduleBlock props={{ ...demo.props, slots: [...demo.props.slots, ...stray] }} changes={{}} state="ready" />,
    )
    expect(drawnItems(container)).toEqual(drawnOrder(demo.props))
  })

  it('a slot’s actions are buttons named with the slot; a slot with only a link is one link', async () => {
    const demo = scheduleBlock.demo('en')
    const onAction = vi.fn()
    const { container } = renderBlock('en', <ScheduleBlock props={demo.props} changes={{}} state="ready" onAction={onAction} />)
    const slot = demo.props.slots[1]
    await userEvent.click(screen.getByRole('button', { name: `Start: ${slot.title}` }))
    await userEvent.click(screen.getByRole('button', { name: `Move: ${slot.title}` }))
    expect(onAction.mock.calls).toEqual([
      ['start', 'zl-2'],
      ['move', 'zl-2'],
    ])
    const linkRow = container.querySelector('[data-item="ch-1"]')
    expect(linkRow?.tagName).toBe('A')
    expect(linkRow).toHaveAttribute('href', '/m/appointments')
    // With actions the title is the link.
    expect(within(container.querySelector<HTMLElement>('[data-item="zl-1"]')!).getByRole('link')).toHaveTextContent(
      demo.props.slots[0].title,
    )
  })

  it.each(localesUnderTest)('%s: the gallery demo renders the block at three container widths', (locale) => {
    const { container } = renderBlock(locale, <ScheduleBlockDemo />)
    expect(container.querySelectorAll('[data-slot="schedule-scroller"]')).toHaveLength(4)
    expect(container.querySelector('[data-demo-width="narrow"] [data-slot="schedule"]')).not.toBeNull()
    expect(container.querySelector('[data-demo-width="medium"] [data-slot="schedule"]')).not.toBeNull()
  })
})
