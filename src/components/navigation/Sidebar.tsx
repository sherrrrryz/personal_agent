import { ChevronDownIcon, PanelLeftIcon, XIcon } from 'lucide-react'
import { useId, useRef, useState, type ReactElement, type ReactNode } from 'react'

import { Button } from '@/components/actions'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Sidebar as KitSidebar,
  SidebarContent as KitSidebarContent,
  SidebarFooter as KitSidebarFooter,
  SidebarGroup as KitSidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader as KitSidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider as KitSidebarProvider,
} from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useT } from '@/i18n'

import { SidebarPlacementContext, useSidebar, type SidebarMode, type SidebarPlacement } from './sidebar-context'

export type SidebarProviderProps = {
  /** Open with labels, or folded into the icon rail. The shell decides it from the size class. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  placement?: SidebarPlacement
  /** The `Sidebar`, and beside it whatever it navigates. */
  children: ReactNode
}

/** Holds the sidebar's state; `Sidebar`, `SidebarTrigger` and the page content sit inside it, side by side. */
export function SidebarProvider({ placement = 'viewport', children, ...state }: SidebarProviderProps) {
  return (
    <SidebarPlacementContext value={placement}>
      {/* In the viewport the app stands on the canvas, the floating sidebar and the cards over it (D-50). */}
      <KitSidebarProvider {...state} className={placement === 'inline' ? 'min-h-0' : 'bg-canvas'}>
        {children}
      </KitSidebarProvider>
    </SidebarPlacementContext>
  )
}

export type SidebarProps = {
  /** Names the navigation landmark, and the sheet in the compact size class. */
  'aria-label': string
  /** `SidebarHeader`, `SidebarContent`, `SidebarFooter`. */
  children: ReactNode
}

/**
 * The app's navigation, as stock shadcn/ui draws it (D-43) in the kit's own `floating` variant
 * (D-50: a panel with its background, ring and small shadow, set off the canvas): open, an icon
 * rail, or — in the compact size class — a sheet off the canvas that `SidebarTrigger` opens.
 */
export function Sidebar({ 'aria-label': label, children }: SidebarProps) {
  const t = useT('navigation')
  const { mode, placement, setSheetOpen } = useSidebar()
  const body = (
    <>
      {mode === 'sheet' && (
        <div className="flex justify-end p-2">
          <Button variant="ghost" size="icon" aria-label={t('sidebar.close')} onClick={() => setSheetOpen(false)}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      )}
      <nav aria-label={label} className="flex min-h-0 flex-1 flex-col">
        {children}
      </nav>
    </>
  )
  if (placement === 'inline') {
    return (
      <KitSidebar collapsible="none" className={mode === 'rail' ? 'w-(--sidebar-width-icon)' : undefined}>
        {body}
      </KitSidebar>
    )
  }
  return (
    <KitSidebar variant="floating" collapsible="icon" mobileTitle={label}>
      {body}
    </KitSidebar>
  )
}

/**
 * The button that opens the sheet (compact) or folds the sidebar into the rail and back. In the
 * app it sits at the top of the sidebar, in `SidebarHeader`; the page header keeps one only to
 * open the compact sheet (D-53).
 */
export function SidebarTrigger() {
  const t = useT('navigation')
  const { mode, open, sheetOpen, toggle } = useSidebar()
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t('sidebar.toggle')}
      aria-expanded={mode === 'sheet' ? sheetOpen : open}
      onClick={toggle}
    >
      <PanelLeftIcon aria-hidden="true" />
    </Button>
  )
}

/** The top of the sidebar: the product or workspace name. Does not scroll. */
export function SidebarHeader({ children }: { children: ReactNode }) {
  return <KitSidebarHeader>{children}</KitSidebarHeader>
}

/**
 * The bottom of the sidebar: settings, preferences. Does not scroll. Holds
 * `SidebarGroup`s, which bring their own padding — the kit's would double it
 * and push a rail item out of the rail.
 */
export function SidebarFooter({ children }: { children: ReactNode }) {
  return <KitSidebarFooter className="gap-0 p-0">{children}</KitSidebarFooter>
}

/** The scrolling middle: `SidebarGroup`s. The kit stops the rail from scrolling; a short window needs it to. */
export function SidebarContent({ children }: { children: ReactNode }) {
  return <KitSidebarContent className="group-data-[collapsible=icon]:overflow-auto">{children}</KitSidebarContent>
}

type GroupBase = {
  /** The group's heading; it names the list. In the rail it is kept for assistive technology only. */
  label: string
  /** `SidebarItem`s. */
  children: ReactNode
}

type PlainGroup = GroupBase & { collapsible?: false }

type CollapsibleGroup = GroupBase & {
  /** The heading becomes a button that shows and hides the list. */
  collapsible: true
  /** Stands for the whole group in the rail, where pressing it opens the sidebar with the group shown. */
  icon: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

export type SidebarGroupProps = PlainGroup | CollapsibleGroup

/** Deviations from stock for the group heading, if the matrix forces any (navigation.md § Deviations from stock). */
const groupLabelClass: string | undefined = undefined

/** A titled list of items. */
export function SidebarGroup(props: SidebarGroupProps) {
  const { label, children } = props
  const { mode, setOpen } = useSidebar()
  const id = useId()
  const [own, setOwn] = useState(props.collapsible ? (props.defaultOpen ?? false) : true)

  if (!props.collapsible) {
    return (
      <KitSidebarGroup>
        {mode === 'rail' ? (
          <span id={id} className="sr-only">
            {label}
          </span>
        ) : (
          <SidebarGroupLabel id={id} className={groupLabelClass}>
            {label}
          </SidebarGroupLabel>
        )}
        <SidebarGroupContent>
          <SidebarMenu aria-labelledby={id}>
            {children}
          </SidebarMenu>
        </SidebarGroupContent>
      </KitSidebarGroup>
    )
  }

  const shown = props.open ?? own
  const change = (next: boolean) => {
    setOwn(next)
    props.onOpenChange?.(next)
  }

  if (mode === 'rail') {
    return (
      <KitSidebarGroup>
        <SidebarMenu>
          <SidebarItem
            icon={props.icon}
            label={label}
            onClick={() => {
              setOpen(true)
              change(true)
            }}
          />
        </SidebarMenu>
      </KitSidebarGroup>
    )
  }

  return (
    <Collapsible open={shown} onOpenChange={(next) => change(next)} render={<KitSidebarGroup />}>
      <div className="flex">
        <CollapsibleTrigger
          id={id}
          render={
            <Button variant="ghost" size="sm">
              <ChevronDownIcon aria-hidden="true" className={shown ? 'rotate-180' : undefined} />
              {label}
            </Button>
          }
        />
      </div>
      <CollapsibleContent render={<SidebarGroupContent />}>
        <SidebarMenu aria-labelledby={id}>
          {children}
        </SidebarMenu>
      </CollapsibleContent>
    </Collapsible>
  )
}

// Deviations from stock for an item (navigation.md § Deviations from stock):
// - One line, cut short with an ellipsis, as the kit draws it (D-76; D-43's
//   wrapping label is withdrawn). The label is the cut element and says so
//   (`data-matrix-allow="clip"`); the whole of it is the item's accessible
//   name and, when it is cut, the kit's tooltip on hover and focus.
// - The kit's height as a minimum, not a fixed height (rule 10): one line of
//   the default size is exactly the kit's height.
// - The badge stands inside the button, after the label, so the label is cut
//   before it — the kit lays it over the end of the row, where a label longer
//   than the row ran under it (D-76).
const itemClass = 'h-auto min-h-8 py-1.5'
const subItemClass = 'h-auto min-h-7 py-1'
// The kit's own cut, which it gives the last `span` of a button; with the badge after it the label is no longer
// the last span, so the cut is named here.
const labelClass = 'min-w-0 flex-1 truncate'
// The kit's badge, in the row's flow instead of over its end; it takes the row's colour in every state
// (stock reaches the same colours from beside the button, by `peer-*` rules that cannot match inside it).
const badgeClass = 'static shrink-0 text-inherit'

/**
 * Whether a label is cut short, read when the pointer enters its item or the item takes focus — the moments
 * its tooltip can show. Only the open sidebar is measured: in the rail the label is visually hidden (a 1 px
 * box, always "cut") and in the sheet there is no tooltip; a reading left from another mode never counts.
 * jsdom lays nothing out: there both widths are 0 and nothing is cut.
 */
function useCut<T extends HTMLElement>(mode: SidebarMode) {
  const ref = useRef<T>(null)
  const [reading, setReading] = useState<{ mode: SidebarMode; cut: boolean }>({ mode, cut: false })
  const measure = () => {
    const label = ref.current
    setReading({ mode, cut: mode === 'open' && label != null && label.scrollWidth > label.clientWidth })
  }
  return { ref, cut: reading.mode === mode && reading.cut, measure }
}

export type SidebarItemProps = {
  /** Decorative: the label names the item. */
  icon: ReactNode
  label: string
  /** A count or short status at the end of the row; part of the item's name. As in the kit, not drawn in the rail. */
  badge?: ReactNode
  /** The item of the page that is open. */
  current?: boolean
  disabled?: boolean
  /** The element that navigates — a router link. Without it the item is a button. */
  render?: ReactElement
  onClick?: () => void
  /** `SidebarSubItem`s — one level. Not shown in the rail. */
  children?: ReactNode
}

/**
 * One destination. Open: icon, label on one line, badge. A label cut short shows whole in a tooltip. Rail: the
 * icon, with the label as its name and tooltip.
 */
export function SidebarItem({ icon, label, badge, current = false, disabled, render, onClick, children }: SidebarItemProps) {
  const { mode } = useSidebar()
  const rail = mode === 'rail'
  const { ref, cut, measure } = useCut<HTMLSpanElement>(mode)
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        render={render}
        isActive={current}
        aria-current={current ? 'page' : undefined}
        aria-disabled={disabled || undefined}
        // In the rail, the kit's tooltip with the name. Open, the same tooltip, shown only while the label is cut.
        // Never in the sheet: an open tooltip, even a hidden one, takes the first Escape — there that press must
        // close the sheet.
        tooltip={rail ? label : mode === 'open' ? { children: label, hidden: !cut } : undefined}
        onPointerEnter={measure}
        onFocus={measure}
        onClick={disabled ? (event) => event.preventDefault() : onClick}
        className={itemClass}
      >
        <span aria-hidden="true" className="flex shrink-0">
          {icon}
        </span>
        {/* The count stays in the item's name; the badge drawn after the label is hidden from assistive technology. */}
        <span ref={ref} className={rail ? 'sr-only' : labelClass} data-matrix-allow={rail ? undefined : 'clip'}>
          {label}
          {badge != null && <span className="sr-only"> {badge}</span>}
        </span>
        {badge != null && !rail && (
          <SidebarMenuBadge aria-hidden="true" className={badgeClass}>
            {badge}
          </SidebarMenuBadge>
        )}
      </SidebarMenuButton>
      {children != null && !rail && <SidebarMenuSub>{children}</SidebarMenuSub>}
    </SidebarMenuItem>
  )
}

export type SidebarSubItemProps = {
  label: string
  current?: boolean
  /** The link that navigates — a sub-item is always a destination. */
  render: ReactElement
}

/**
 * A destination one level under a `SidebarItem`: its label on one line, cut short as the kit cuts it, and whole
 * in a tooltip while it is cut — the kit's sub-item has no tooltip of its own, so it gets one the way the kit's
 * `SidebarMenuButton` makes its own (`TooltipTrigger` as the rendered element).
 */
export function SidebarSubItem({ label, current = false, render }: SidebarSubItemProps) {
  const { mode } = useSidebar()
  const { ref, cut, measure } = useCut<HTMLSpanElement>(mode)
  const button = (
    <SidebarMenuSubButton
      // Never in the sheet, for the reason `SidebarItem` gives.
      render={mode === 'sheet' ? render : <TooltipTrigger render={render} />}
      isActive={current}
      aria-current={current ? 'page' : undefined}
      onPointerEnter={measure}
      onFocus={measure}
      className={subItemClass}
    >
      <span ref={ref} data-matrix-allow="clip">
        {label}
      </span>
    </SidebarMenuSubButton>
  )
  return (
    <SidebarMenuSubItem>
      {mode === 'sheet' ? (
        button
      ) : (
        <Tooltip>
          {button}
          <TooltipContent side="right" align="center" hidden={!cut}>
            {label}
          </TooltipContent>
        </Tooltip>
      )}
    </SidebarMenuSubItem>
  )
}
