import { cn } from '@/lib/utils'

import { pawPath, shapeGrid } from './paw-shapes'

export type PawLoaderProps = {
  /**
   * Its name, from the messages, when it stands alone: it is then a `status`. Leave it out when status
   * text sits beside it — the row is then hidden from assistive technology and the text speaks.
   */
  label?: string
  className?: string
}

/** Three prints, alternately a little above and below the line, heading the way the text reads. */
const prints = ['-translate-y-0.5', 'translate-y-0.5', '-translate-y-0.5'] as const

/**
 * Something is being worked on (D-67, owner: "按方案做"): a short row of paw prints that appear one after
 * another, as if walking — the pet-shop stand-in for the kit's `Spinner` wherever there is room for a row
 * (the AI thinking, building, researching; a data surface loading). Its prints are `currentColor`, so it
 * takes the colour of the line it sits in. Under reduced motion the row stands still, every print shown.
 * Takes no outer margin. A small control keeps the kit's `Spinner` (`components/feedback.md`).
 */
export function PawLoader({ label, className }: PawLoaderProps) {
  const named = label !== undefined && label !== ''
  return (
    <span
      data-slot="paw-loader"
      role={named ? 'status' : undefined}
      aria-label={named ? label : undefined}
      aria-hidden={named ? undefined : true}
      className={cn('paw-walk inline-flex shrink-0 items-center gap-0.5', className)}
    >
      {prints.map((offset, index) => (
        // The prints have no identity but their order, which is fixed. An icon: its size is its shape.
        <svg key={index} viewBox={`0 0 ${shapeGrid} ${shapeGrid}`} aria-hidden="true" focusable="false" className={cn('size-3.5 rotate-45 fill-current', offset)}>
          <path d={pawPath} />
        </svg>
      ))}
    </span>
  )
}
