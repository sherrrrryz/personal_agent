import { useRef, type ReactNode } from 'react'

import {
  Dialog as KitDialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

import { overlayScroll, overlaySurface, rootProps, type OverlayControl } from './overlay-control'

export type DialogProps = OverlayControl & {
  /** The heading; it names the dialog. */
  title: ReactNode
  /** One or two sentences under the title; the dialog's description. */
  description?: ReactNode
  /** The actions: our `Button`s. They wrap beneath the content. */
  footer?: ReactNode
  /**
   * `default`: the kit's own measure, for a short task. `wide`: a large window
   * in the middle of the screen for a whole working surface (功能设置, D-52);
   * what does not fit scrolls inside it, and its background is solid: the
   * kit's own `bg-popover`, not frosted (D-52). `roomy`: frosted like the
   * default, but wider and with more room inside, for a few paragraphs to read
   * at ease — the welcome before the first run (D-56).
   */
  size?: 'default' | 'wide' | 'roomy'
  /**
   * Where focus goes on opening. `first` (the kit's default): the first
   * control. `dialog`: the dialog itself, so no control shows a focus ring
   * before she presses Tab — for a dialog no control of hers opened, such as
   * the welcome on arrival (D-56); Tab reaches the first control from there.
   */
  focus?: 'first' | 'dialog'
  children?: ReactNode
}

// The kit's `sm:max-w-sm` gives way to a wider measure; under `sm` the kit's own inset holds.
// `roomy` (D-56) also doubles the kit's inset and gaps. The surface keeps the kit's padding (its
// footer bleeds to the edge by it); the header and the body add as much again, the footer twice that,
// and the kit's close button moves in to match (reached through the surface: it takes no class).
const roomy = 'gap-6 sm:max-w-xl [&_[data-slot=dialog-close]]:top-4 [&_[data-slot=dialog-close]]:right-4'
const roomyInset = { header: 'px-4 pt-4', body: 'px-4', footer: 'px-8' } as const
const sizeClass = { default: '', wide: 'max-h-11/12 sm:max-w-4xl xl:max-w-6xl', roomy } as const
// The default and roomy dialogs are frosted (D-47); the wide one keeps the kit's opaque background (D-52).
const surfaceClass = { default: overlaySurface, wide: overlayScroll, roomy: overlaySurface } as const

/**
 * A task that interrupts the page: focus moves in, stays in, and returns to
 * the trigger; Escape, the close button or a press outside closes it.
 */
export function Dialog({ trigger, title, description, footer, size = 'default', focus = 'first', children, ...control }: DialogProps) {
  const t = useT('navigation')
  const popup = useRef<HTMLDivElement>(null)
  return (
    <KitDialog {...rootProps(control)}>
      {trigger && <DialogTrigger render={trigger} />}
      {/* The kit's own close button, named in the user's language. */}
      <DialogContent
        ref={popup}
        initialFocus={focus === 'dialog' ? popup : true}
        closeLabel={t('overlay.close')}
        className={cn(surfaceClass[size], sizeClass[size])}
        data-size={size}
      >
        <DialogHeader className={size === 'roomy' ? roomyInset.header : undefined}>
          <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
          {description != null && <DialogDescription className="wrap-anywhere">{description}</DialogDescription>}
        </DialogHeader>
        {children != null && <div className={cn('min-w-0 wrap-anywhere', size === 'roomy' && roomyInset.body)}>{children}</div>}
        {footer != null && <DialogFooter className={size === 'roomy' ? roomyInset.footer : undefined}>{footer}</DialogFooter>}
      </DialogContent>
    </KitDialog>
  )
}
