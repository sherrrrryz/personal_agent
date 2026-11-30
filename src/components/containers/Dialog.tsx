import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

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
  /**
   * Where focus goes on closing, when there is no trigger to return to — the
   * control that opened it has left the page (the tour's 完成, D-69). Unset:
   * the kit's default, back to the trigger.
   */
  returnFocus?: () => HTMLElement | null
  /**
   * The shell's chat bar stays in view and in use while it is open (功能设置,
   * D-62; the shell's `useChatBarWindow` says whether there is a bar). The
   * dialog is then non-modal — the shell makes the rest of the page inert, so
   * focus moves between the dialog and the bar alone — and stands centred in
   * what the bar leaves above it, never under it (the bar's measured size,
   * `--shell-bar-size`) — and, with the chat docked at the inline end
   * (D-68), in what the dock leaves beside it (`--shell-dock-size`). Escape, the close button and a press on the scrim
   * still close it; focus moving into the bar, or Escape pressed there, does not.
   */
  besideChatBar?: boolean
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

// Beside the chat bar (D-62) the dialog takes the kit's centring and its eleven twelfths of the
// window's height from what the bar leaves above it. Beside the docked chat (D-68) it is centred in
// what the dock leaves at the inline start, and keeps the kit's inset (`max-w-[calc(100%-2rem)]`,
// eight spacing steps) from both edges of that room; the kit's size caps still hold. The bar's and
// the dock's sizes are measured, not design values. (The shell is left to right in both locales.)
const room = 'calc(100% - var(--shell-bar-size, 0%))'
const across = 'calc(100% - var(--shell-dock-size, 0%))'
const besideBar: CSSProperties = {
  top: `calc(${room} / 2)`,
  maxBlockSize: `calc(${room} * 11 / 12)`,
  left: `calc(${across} / 2)`,
  width: `calc(${across} - var(--spacing) * 8)`,
}

/**
 * A task that interrupts the page: focus moves in, stays in, and returns to
 * the trigger; Escape, the close button or a press outside closes it. Beside
 * the chat bar (`besideChatBar`, D-62) focus may also move to the bar and back.
 */
export function Dialog({
  trigger,
  title,
  description,
  footer,
  size = 'default',
  focus = 'first',
  returnFocus,
  besideChatBar = false,
  children,
  ...control
}: DialogProps) {
  const t = useT('navigation')
  const popup = useRef<HTMLDivElement>(null)
  const actions = useRef<{ close: () => void; unmount: () => void } | null>(null)
  const props = rootProps(control)

  // Non-modal, the kit closes on any press outside and on focus leaving — the bar is outside. So it
  // is told not to (`disablePointerDismissal`), and a press on this dialog's own scrim closes it here.
  useEffect(() => {
    if (!besideChatBar) return
    const document = popup.current?.ownerDocument ?? window.document
    function onPointerDown(event: PointerEvent) {
      // The scrim is the popup's sibling in the portal (the kit's focus guards stand between them).
      const target = event.target
      if (event.button !== 0 || !(target instanceof Element) || !target.matches('[data-slot="dialog-overlay"]')) return
      if (target.parentElement === popup.current?.parentElement) actions.current?.close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [besideChatBar])

  return (
    <KitDialog
      {...props}
      actionsRef={actions}
      {...(besideChatBar && {
        modal: false,
        disablePointerDismissal: true,
        onOpenChange: (open: boolean, details: { reason: string; event: Event; cancel: () => void }) => {
          // Escape in the bar is the bar's (it closes its own panel); the dialog keeps to its own.
          const target = details.event?.target
          if (!open && details.reason === 'escape-key' && target instanceof Node && !popup.current?.contains(target)) {
            details.cancel()
            return
          }
          props.onOpenChange?.(open)
        },
      })}
    >
      {trigger && <DialogTrigger render={trigger} />}
      {/* The kit's own close button, named in the user's language. */}
      <DialogContent
        ref={popup}
        initialFocus={focus === 'dialog' ? popup : true}
        finalFocus={returnFocus ?? true}
        closeLabel={t('overlay.close')}
        className={cn(surfaceClass[size], sizeClass[size])}
        style={besideChatBar ? besideBar : undefined}
        data-size={size}
        data-beside-chat-bar={besideChatBar || undefined}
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
