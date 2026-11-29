import { Undo2Icon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/containers'
import { useT } from '@/i18n'

import { GuideContext, guideFree, guideSteps, useGuide, type Guide, type GuideRewindTo, type GuideStep } from './guide-steps'

// Every way of using the page with the pointer or the keys. Tab and Shift+Tab still move focus.
const lockedEvents = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'keydown'] as const

/** The target of a step, when it is on the page and ready to be clicked. */
function readyTarget(step: GuideStep | null): HTMLElement | null {
  if (!step) return null
  const target = document.querySelector<HTMLElement>(step.target)
  return target && !target.matches(':disabled, [aria-disabled="true"], [aria-busy="true"]') ? target : null
}

/**
 * Holds the tour (D-57): which step she is on, 返回上一步, the lock and the
 * tip. While the tour runs a click, a press or a key anywhere but on the
 * step's target, 返回上一步, the ⋯ button (and its menu) or an open dialog
 * (添加功能's, D-58) is stopped before
 * the page sees it; Tab still moves focus, and the page still scrolls. A
 * click on the target goes through and moves the tour on.
 */
export function GuideProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState<number | null>(null)
  const rewinder = useRef<((to: GuideRewindTo) => void) | null>(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const step = index === null ? null : (guideSteps[index] ?? null)

  // A step back onto another page: that page's screen is not mounted yet, so the rewind waits for it
  // to hand over its rewinder (step 2's first step back to step 1's 下一步, D-58).
  const pending = useRef<GuideRewindTo | null>(null)

  const back = useCallback(() => {
    if (index === null) return
    const to: GuideRewindTo = index === 0 ? 'welcome' : guideSteps[index - 1].id
    const path = guideSteps[Math.max(0, index - 1)].path
    // Before the first step there is the welcome: the tour waits until she closes it again.
    setIndex(index === 0 ? null : index - 1)
    if (path === pathname) {
      rewinder.current?.(to)
      return
    }
    pending.current = to
    navigate(path)
  }, [index, navigate, pathname])

  const onRewind = useCallback((rewind: ((to: GuideRewindTo) => void) | null) => {
    rewinder.current = rewind
    if (rewind && pending.current !== null) {
      const to = pending.current
      pending.current = null
      rewind(to)
    }
  }, [])

  const guide = useMemo<Guide>(() => ({ step, start: () => setIndex(0), back, onRewind }), [step, back, onRewind])

  // The lock. Listening on the window, in the capture phase, it sees every event before the page does.
  const current = useRef(step)
  useEffect(() => {
    current.current = step
  }, [step])
  const running = step !== null
  useEffect(() => {
    if (!running) return
    function stop(event: Event) {
      const where = event.target instanceof Element ? event.target : null
      if (event instanceof KeyboardEvent && event.key === 'Tab') return
      // A menu or a dialog the tour has opened (the ⋯ menu; 添加功能's dialog, D-58) stays usable — the
      // dialog's backdrop too, so a press outside closes it as the kit does (it covers 返回上一步).
      if (where?.closest('[data-guide-free], [data-slot="dropdown-menu-content"], [data-slot="dialog-content"], [data-slot="dialog-overlay"]')) return
      const target = readyTarget(current.current)
      if (target && where && target.contains(where)) {
        // The page acts on the click first; then the tour moves on.
        if (event.type === 'click') setTimeout(() => setIndex((at) => (at === null ? null : at + 1)))
        return
      }
      event.preventDefault()
      event.stopPropagation()
    }
    for (const type of lockedEvents) window.addEventListener(type, stop, { capture: true, passive: false })
    return () => {
      for (const type of lockedEvents) window.removeEventListener(type, stop, { capture: true })
    }
  }, [running])

  return (
    <GuideContext value={guide}>
      {children}
      <GuideTip step={step} />
    </GuideContext>
  )
}

type Box = { top: number; left: number; width: number; height: number }

/**
 * Words on the kit's `Tooltip`, held open, its arrow pointing at an element
 * found by `find` — the guide's tip (D-57), and the demo note beside 添加功能's
 * dialog (D-58). The tooltip hangs on a transparent stand-in laid over the
 * element (followed every frame, so it moves with the page), so the element
 * itself is untouched and stays clickable. Nothing is drawn while `find`
 * finds nothing laid out. The tooltip is hidden from assistive technology:
 * whoever shows one says its words another way (a live region, a dialog's own text).
 */
export function PointingTip({
  find,
  side,
  children,
  ...data
}: {
  /** The element pointed at, or null while there is none ready. Called every frame. */
  find: () => HTMLElement | null
  side: 'top' | 'bottom' | 'left' | 'right'
  children: ReactNode
} & Record<`data-${string}`, string>) {
  const [box, setBox] = useState<Box | null>(null)
  const finder = useRef(find)
  useEffect(() => {
    finder.current = find
  }, [find])

  useEffect(() => {
    let frame = 0
    const follow = () => {
      const found = finder.current()?.getBoundingClientRect() ?? null
      // Laid out and on show: an element with no size (hidden, or not laid out yet) gets no tip.
      const next = found && found.width > 0 && found.height > 0 ? found : null
      setBox((was) =>
        next === null
          ? null
          : was && was.top === next.top && was.left === next.left && was.width === next.width && was.height === next.height
            ? was
            : { top: next.top, left: next.left, width: next.width, height: next.height },
      )
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [])

  if (!box) return null
  // The stand-in goes to the body: inside a transformed ancestor (a dialog), `fixed` would be laid out
  // against that ancestor instead of the window.
  return createPortal(
    <Tooltip open>
      <TooltipTrigger render={<span aria-hidden="true" data-guide-anchor="" className="pointer-events-none fixed" style={box} />} />
      <TooltipContent side={side} aria-hidden="true" {...data}>
        {children}
      </TooltipContent>
    </Tooltip>,
    document.body,
  )
}

/**
 * The guide's words at the step's target, once it is ready (`PointingTip`).
 * The words reach assistive technology once, through a polite live region.
 */
function GuideTip({ step }: { step: GuideStep | null }) {
  const t = useT('onboarding')
  const [ready, setReady] = useState(false)
  const find = useCallback(() => readyTarget(step), [step])

  useEffect(() => {
    let frame = 0
    const watch = () => {
      const target = readyTarget(step)
      const rect = target?.getBoundingClientRect()
      setReady(Boolean(rect && rect.width > 0 && rect.height > 0))
      frame = requestAnimationFrame(watch)
    }
    watch()
    return () => cancelAnimationFrame(frame)
  }, [step])

  const words = step && ready ? t(step.say) : ''
  return (
    <>
      <p role="status" className="sr-only">
        {words}
      </p>
      {step && (
        // Keyed by step: each step's tip is drawn afresh at its own target.
        <PointingTip key={step.id} find={find} side={step.side} data-guide-tip={step.id}>
          {t(step.say)}
        </PointingTip>
      )}
    </>
  )
}

/**
 * 返回上一步 (D-57): while the tour runs, at the bottom end corner beside the ⋯
 * button and frosted like it. It takes her back one step, which plays again;
 * from the first step, back to the welcome.
 */
export function GuideBack() {
  const t = useT('onboarding')
  const { step, back } = useGuide()
  if (!step) return null
  return (
    <div {...guideFree} className="surface-frosted pointer-events-auto rounded-full bg-background p-1 ring-1 ring-foreground/10">
      <Button variant="ghost" onClick={back}>
        <Undo2Icon aria-hidden="true" />
        {t('guide.back')}
      </Button>
    </div>
  )
}
