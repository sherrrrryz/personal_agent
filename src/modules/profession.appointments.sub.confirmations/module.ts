import { moduleId, tableId } from '@/fixtures/keys'
import { formatTime } from '@/i18n'
import { findModule, rowOf, stringCell, tableOf, toDate, type ModuleDefinition } from '@/runtime'
import { pageTools, petAvatar } from '@/screens/profession/page-tools'
import { modulePath } from '@/shell'

// `profession.appointments.sub.confirmations` 预约确认 (spec part 3 § Screens
// and flows; D-65): how many confirmation emails went out and how many were
// confirmed, every email sent — one row per customer, its status as a word
// (待确认 until the customer confirms) — the email itself, and what the
// workflow does.

const definition: ModuleDefinition = {
  id: moduleId.confirmations,
  page(view, _preview, { locale }) {
    const tools = pageTools(view, locale)
    const { t, cell } = tools
    const table = tableOf(view, tableId.confirmations)
    const rows = table?.rows ?? []
    const owner = findModule(view, table?.ownerModuleId ?? moduleId.confirmations)
    if (rows.length === 0) {
      const title = owner?.nextRunAt
        ? t('confirmations.empty.title', { time: formatTime(locale, toDate(owner.nextRunAt)) })
        : t('confirmations.empty.title.none')
      return { blocks: [tools.empty('confirmations.empty.section', title, t('confirmations.empty.body'))] }
    }
    const count = (status: string) => tools.number(rows.filter((row) => row.cells.status === status).length)
    const appointments = tableOf(view, tableId.appointments)
    return {
      blocks: [
        {
          key: 'summary',
          block: 'block.summary',
          title: t('summary.title'),
          span: 'full',
          props: {
            items: [
              { id: 'sent', label: t('confirmations.summary.sent'), value: tools.number(rows.length) },
              { id: 'replied', label: t('confirmations.summary.replied'), value: count('replied') },
              { id: 'waiting', label: t('confirmations.summary.waiting'), value: count('sent') },
              // 无回复 only once there is one: the first evening has none (D-65).
              ...(rows.some((row) => row.cells.status === 'no-reply')
                ? [{ id: 'no-reply', label: t('confirmations.summary.noReply'), value: count('no-reply') }]
                : []),
            ],
          },
        },
        {
          key: 'customers',
          block: 'block.list',
          title: t('confirmations.customers.title'),
          span: 'full',
          props: {
            // Newest first: tonight's emails above last night's.
            items: [...rows]
              .sort((a, b) => String(b.cells.sentAt ?? '').localeCompare(String(a.cells.sentAt ?? '')))
              .map((row) => {
                const booking = rowOf(appointments, String(row.cells.appointment))
                const booked = stringCell(booking, 'start')
                const sent = stringCell(row, 'sentAt')
                return {
                  id: row.id,
                  title: t('confirmations.customer.title', { customer: cell(table, row, 'customer'), dog: tools.dogName(String(row.cells.dog)) }),
                  meta: t('confirmations.customer.meta', {
                    booking: booked ? tools.dateTime(booked) : t('cell.none'),
                    groomer: booking ? cell(appointments, booking, 'groomer') : t('cell.none'),
                    sent: sent ? tools.dateTime(sent) : t('cell.none'),
                  }),
                  avatar: petAvatar(String(row.cells.dog)),
                  badges: [{ label: cell(table, row, 'status') }],
                }
              }),
          },
        },
        {
          key: 'mail',
          block: 'block.text',
          title: t('confirmations.mail.title'),
          span: 'full',
          props: { body: t('confirmations.mail.body') },
        },
        {
          key: 'note',
          block: 'block.text',
          title: t('confirmations.note.title'),
          span: 'full',
          props: {
            body: t('confirmations.note.body'),
            links: [{ label: t('confirmations.note.workflow'), href: `${modulePath(owner?.id ?? moduleId.confirmations)}/workflow` }],
          },
        },
      ],
    }
  },
}

export default definition
