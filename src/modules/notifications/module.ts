import { moduleId, tableId } from '@/fixtures/keys'
import { groupsByModule } from '@/fixtures/scripts'
import { formatDateTime, formatNumber, translate, type MessageKey, type MessageParams } from '@/i18n'
import { datePart, isResolved, resolveModule, stringCell, tableOf, toDate, versionOf, type MemoryRow, type ModuleDefinition } from '@/runtime'
import type { PageBlock } from '@/blocks/types'
import { modulePath } from '@/shell'

// 通知 (`notifications`, spec part 3 § Screens and flows): the figures, one
// `block.proposal` per deferred item of any module — each naming the module it
// comes from — and the important items the workflow ranked. The first
// unresolved proposal is the page's primary action. An item she has decided
// stays, with its outcome, until the story day is over; the line of 重要的事
// that only announced it goes at once. A proposal to change a workflow links
// to the editor, which opens on the change. With nothing waiting and nothing
// ranked the page is one `block.empty`.
//
// Once its workflow has the step 按功能分组 (D-63, the guided tour's
// conversation adds it), 重要的事 is one `block.list` per feature it comes
// from, titled with the feature and its count — the fuller groups first, a
// tie going to the newest item, newest first within a group; an item no
// longer names its feature, the heading does. 概况 and 待你确认 stay on top.

/** The key of a proposal's block is the proposal's id, so its 接受 / 拒绝 name it. */
const definition: ModuleDefinition = {
  id: moduleId.notifications,

  page(view, _preview, { locale }) {
    const t = (key: MessageKey<'base-modules'>, params?: MessageParams) => translate(locale, 'base-modules', key, params)
    const source = (id: string, tab: 'page' | 'workflow' = 'page') => {
      const module = resolveModule(view, id)?.module
      const path = module && !module.archived ? modulePath(module.id) : undefined
      return { label: module?.name[locale] ?? id, href: path && tab === 'workflow' ? `${path}/workflow` : path }
    }

    const today = datePart(view.storyTime)
    // Newest first. A deferred item waits here until every part is decided, and stays for the rest of that day.
    const shown = [...view.proposals]
      .reverse()
      .filter((proposal) => proposal.mode === 'deferred' && (!isResolved(proposal) || datePart(proposal.decidedAt ?? '') === today))
    const waiting = shown.filter((proposal) => !isResolved(proposal))
    const decided = new Set(view.proposals.filter(isResolved).map((proposal) => proposal.id))
    const notices = [...(tableOf(view, tableId.notices)?.rows ?? [])]
      .filter((row) => !decided.has(stringCell(row, 'proposal') ?? ''))
      .sort((a, b) => (stringCell(b, 'at') ?? '').localeCompare(stringCell(a, 'at') ?? ''))

    if (shown.length === 0 && notices.length === 0) {
      return {
        blocks: [
          {
            key: 'empty',
            block: 'block.empty',
            title: t('notifications.empty.section'),
            span: 'full',
            props: { title: t('notifications.empty.title'), body: t('notifications.empty.body') },
          },
        ],
      }
    }

    const newToday =
      waiting.filter((proposal) => datePart(proposal.at) === today).length +
      notices.filter((row) => datePart(stringCell(row, 'at') ?? '') === today).length

    const blocks: PageBlock[] = [
      {
        key: 'summary',
        block: 'block.summary',
        title: t('notifications.summary'),
        span: 'full',
        props: {
          items: [
            { id: 'awaiting', label: t('notifications.summary.awaiting'), value: formatNumber(locale, waiting.length) },
            { id: 'today', label: t('notifications.summary.today'), value: formatNumber(locale, newToday) },
          ],
        },
      },
      ...shown.map(
        (proposal): PageBlock => ({
          key: proposal.id,
          block: 'block.proposal',
          title: proposal.title[locale],
          span: 'full',
          props: {
            mode: proposal.mode,
            summary: proposal.summary?.[locale],
            parts: proposal.parts.map((part) => ({ id: part.id, text: part.text[locale], state: part.state })),
            source: source(proposal.moduleId, proposal.onAccept.action === 'approveWorkflowChange' ? 'workflow' : 'page'),
          },
        }),
      ),
    ]

    const item = (row: MemoryRow, named: boolean) => {
      const from = source(stringCell(row, 'source') ?? '')
      const text = row.cells.text
      const at = stringCell(row, 'at')
      return {
        id: row.id,
        title: typeof text === 'object' && text !== null ? text[locale] : '',
        meta: at ? formatDateTime(locale, toDate(at)) : '',
        badges: named ? [{ label: from.label }] : [],
        href: from.href,
      }
    }

    const workflow = view.workflows.find((each) => each.moduleId === moduleId.notifications)
    if (notices.length > 0 && workflow && groupsByModule(versionOf(workflow))) {
      // Already newest first: a group's first row is its newest, and the order of first sight breaks no tie.
      const groups = new Map<string, MemoryRow[]>()
      for (const row of notices) {
        const from = stringCell(row, 'source') ?? ''
        groups.set(from, [...(groups.get(from) ?? []), row])
      }
      const ordered = [...groups].sort(
        ([, a], [, b]) => b.length - a.length || (stringCell(b[0], 'at') ?? '').localeCompare(stringCell(a[0], 'at') ?? ''),
      )
      for (const [from, rows] of ordered) {
        blocks.push({
          key: `important-${from}`,
          block: 'block.list',
          title: t('notifications.group', { module: source(from).label, count: formatNumber(locale, rows.length) }),
          span: 'full',
          props: { items: rows.map((row) => item(row, false)) },
        })
      }
    } else if (notices.length > 0) {
      blocks.push({
        key: 'important',
        block: 'block.list',
        title: t('notifications.important'),
        span: 'full',
        props: { items: notices.map((row) => item(row, true)) },
      })
    }
    return { blocks }
  },

  onAction({ blockKey, actionId, itemId }, actions, view) {
    if (actionId !== 'accept' && actionId !== 'reject') return
    if (!view.proposals.some((proposal) => proposal.id === blockKey)) return
    actions.resolveProposalPart({ proposalId: blockKey, partId: itemId, resolution: actionId === 'accept' ? 'accepted' : 'rejected' })
  },
}

export default definition
