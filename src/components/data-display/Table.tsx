import { useId, type ComponentProps, type ReactNode } from 'react'

import { focusRing } from '@/components/actions/focus-ring'
import {
  Table as KitTable,
  TableCaption,
  TableCell as KitTableCell,
  TableHead as KitTableHead,
} from '@/components/ui/table'

import type { TableAlign } from './table-align'

export { TableBody, TableFooter, TableHeader, TableRow } from '@/components/ui/table'

type Bare<Props> = Omit<Props, 'className' | 'style'>

const alignClass = { start: 'text-start', end: 'text-end' } as const

export type TableProps = Bare<ComponentProps<'table'>> & {
  /** What the table holds. Shown under it; also the name of its scrolling region. */
  caption: ReactNode
  /**
   * Keeps the caption for assistive technology — it still names the table and
   * its region — without drawing it. Only where the table's name is already
   * plain from what stands around it (功能设置's 资料, D-61).
   */
  captionHidden?: boolean
}

/**
 * A table of records in its own sideways scroller. The scroller is a named
 * region and a tab stop, so the columns that do not fit are reachable with
 * the arrow keys. The kit's own scroller, which has no name and no focus, is
 * switched off.
 */
export function Table({ caption, captionHidden = false, children, ...rest }: TableProps) {
  const captionId = useId()
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      data-slot="table-scroller"
      className={`overflow-x-auto rounded-md *:overflow-visible ${focusRing}`}
    >
      <KitTable {...rest}>
        <TableCaption id={captionId} className={captionHidden ? 'sr-only' : undefined}>
          {caption}
        </TableCaption>
        {children}
      </KitTable>
    </div>
  )
}

export type TableHeadProps = Omit<Bare<ComponentProps<'th'>>, 'align'> & {
  /** `end` for a column of numbers. */
  align?: TableAlign
}

/** A header cell: of its column unless `scope="row"`. */
export function TableHead({ align = 'start', scope = 'col', ...rest }: TableHeadProps) {
  return <KitTableHead {...rest} scope={scope} className={alignClass[align]} />
}

export type TableCellProps = Omit<Bare<ComponentProps<'td'>>, 'align'> & {
  /** `end` for a number. */
  align?: TableAlign
}

export function TableCell({ align = 'start', ...rest }: TableCellProps) {
  return <KitTableCell {...rest} className={alignClass[align]} />
}
