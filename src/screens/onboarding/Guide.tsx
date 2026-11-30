import { Undo2Icon } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'

import { Button } from '@/components/actions'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/containers'
import { celebrate } from '@/components/feedback'
import { useT } from '@/i18n'
import { useRuntime, type RuntimeState } from '@/runtime'
import { ShellTourContext, TourRunningContext, type ShellTour } from '@/shell'

import {
  GuideContext,
  guideFree,
  guideSteps,
  stepPath,
  useGuide,
  type Guide,
  type GuideRegion,
  type GuideRewindTo,
  type GuideStep,
} from './guide-steps'
import { TourEndDialog } from './TourEndDialog'

// Every way of using the page with the pointer or the keys. Tab and Shift+Tab still move focus.
const lockedEvents = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'keydown'] as const
// The part of them a drag is made of: pressing, and letting go (moving is never stopped).
const pressEvents = new Set<string>(['pointerdown', 'mousedown', 'touchstart'])
const releaseEvents = new Set<string>(['pointerup', 'mouseup'])

/**
 * On the shell a step's target may stand out of view in what scrolls — 接受 below the fold of the docked
 * chat (D-68), the canvas low in a short window (D-63). For a moment after its tip appears, while what
 * holds it may still move (the bar's conversation keeps the newest message's start in view), the target
 * is brought into view, the least that will do, whenever what is at its middle is not the target.
 */
function bringIntoView(step: GuideStep) {
  let frames = 0
  const look = () => {
    const target = readyTarget(step)
    if (!target) return
    const box = target.getBoundingClientRect()
    const seen = document.elementFromPoint?.(box.left + box.width / 2, box.top + box.height / 2)
    if (!seen || !target.contains(seen)) target.scrollIntoView?.({ block: 'nearest' })
    // About a second: long enough for the bar's own scrolling to settle.
    if ((frames += 1) < 60) requestAnimationFrame(look)
  }
  look()
}

/** The target of a step, when it is on the page and ready to be clicked. */
function readyTarget(step: GuideStep | null): HTMLElement | null {
  if (!step?.target) return null
  const target = document.querySelector<HTMLElement>(step.target)
  return target && !target.matches(':disabled, [aria-disabled="true"], [aria-busy="true"]') ? target : null
}

// The parts of the shell a step on it blurs or leaves sharp (D-60): the kit sidebar's panel, the
// header, `main` and the chat bar's row.
const regions: Record<GuideRegion, string> = {
  sidebar: '[data-slot="sidebar-inner"]',
  header: '[data-shell-header]',
  main: 'main#main',
  chat: '[data-shell-bar]',
}

function eachRegion(visit: (element: HTMLElement, region: GuideRegion) => void) {
  for (const [region, selector] of Object.entries(regions) as Array<[GuideRegion, string]>)
    for (const element of document.querySelectorAll<HTMLElement>(selector)) visit(element, region)
}

/**
 * What a step on the shell holds away (D-60): every region the step does not
 * keep sharp is made inert — out of the Tab order and hidden from assistive
 * technology, on top of the lock — and marked `data-guide-away`. Where the
 * step says `blur` (its first five steps; D-60 as amended 2026-11-30) it is
 * also marked `data-guide-blurred`, which src/index.css blurs. Checked every
 * frame: the shell's parts mount after the route changes.
 */
function useGuideBlur(sharp: GuideRegion[] | undefined, blur: boolean) {
  const key = sharp?.join(' ')
  useEffect(() => {
    if (key === undefined) return
    const keep = key.split(' ')
    let frame = 0
    const mark = () => {
      eachRegion((element, region) => {
        const away = !keep.includes(region)
        if (element.hasAttribute('data-guide-away') !== away) element.toggleAttribute('data-guide-away', away)
        if (element.hasAttribute('data-guide-blurred') !== (away && blur)) element.toggleAttribute('data-guide-blurred', away && blur)
        if (element.inert !== away) element.inert = away
      })
      frame = requestAnimationFrame(mark)
    }
    mark()
    return () => {
      cancelAnimationFrame(frame)
      eachRegion((element) => {
        element.removeAttribute('data-guide-away')
        element.removeAttribute('data-guide-blurred')
        element.inert = false
      })
    }
  }, [key, blur])
}

/**
 * Where the tour stood on onboarding, kept for the tab in `sessionStorage` (D-66 as amended 2026-11-30;
 * owner: "这一步的引导怎么没有来", "后面的引导都没了"). The step was held only in memory, so a reload in the
 * middle of onboarding — hers, or the dev server's when the code under it changes — ended the tour
 * without a word: no tip on 确认并生成, and none after it. The value is a step's id; anything else
 * (an older build's, a step since renamed) is ignored.
 */
const placeKey = 'pa.tour'

function keepPlace(id: string | null) {
  try {
    if (id === null) window.sessionStorage.removeItem(placeKey)
    else window.sessionStorage.setItem(placeKey, id)
  } catch {
    // Storage can be blocked; the tour still runs, only a reload ends it.
  }
}

function keptPlace(): string | null {
  try {
    return window.sessionStorage.getItem(placeKey)
  } catch {
    return null
  }
}

/**
 * The step to pick the tour up at as the page loads: when the tour was under way on onboarding in this
 * tab, a first run (not onboarded, no forced preview, not re-entry from settings) is on a step's page
 * again — the first step of that page, since the page starts over (the interview from its first
 * question). Not on the welcome step: there the welcome dialog opens again, and closing it starts the
 * tour. Not on the shell: its steps stand on conversations a reload has lost.
 */
function resumeAt(state: RuntimeState, pathname: string, search: string): number | null {
  const kept = keptPlace()
  if (!guideSteps.some((step) => step.id === kept && step.sharp === undefined)) return null
  if (state.onboarded || state.preview !== 'normal' || new URLSearchParams(search).has('from')) return null
  const at = guideSteps.findIndex((step) => step.sharp === undefined && stepPath(step, state) === pathname)
  return at > 0 ? at : null
}

/**
 * Holds the tour (D-57): which step she is on, 返回上一步, the lock and the
 * tip. While the tour runs a click, a press or a key anywhere but on the
 * step's target, 返回上一步, the ⋯ button (and its menu) or an open dialog
 * (添加功能's, D-58) is stopped before
 * the page sees it; Tab still moves focus, and the page still scrolls. A
 * click on the target goes through and moves the tour on.
 *
 * Mounted above the router's screens (`RootLayout`), so the tour goes on
 * from onboarding's 完成 onto the shell (D-60). There a step holds away what it is
 * not about — inert, and blurred on the first five steps (`useGuideBlur`); only 继续 in the tip (a `continue` step) or the
 * target (a `click` step), and 返回上一步 at the header's end (`ShellTour.back`, D-71), respond — no dialog, no menu; and a `hold` step
 * keeps the lock on with nothing to click but what the step leaves `open`: on 功能设置's window, its
 * workflow canvas pans by drag and zooms by its three buttons (D-60 as amended 2026-11-29).
 */
export function GuideProvider({ children }: { children: ReactNode }) {
  const runtime = useRuntime()
  const { pathname, search } = useLocation()
  // A reload in the middle of onboarding picks the tour up again (D-66 as amended 2026-11-30).
  const [index, setIndex] = useState<number | null>(() => resumeAt(runtime.getState(), pathname, search))
  const rewinder = useRef<((to: GuideRewindTo) => void) | null>(null)
  const navigate = useNavigate()
  const step = index === null ? null : (guideSteps[index] ?? null)

  // The tour's place on onboarding is kept for the tab; on the shell, or once the tour is over, it is not.
  useEffect(() => {
    keepPlace(step && step.sharp === undefined ? step.id : null)
  }, [step])
  // Picked up again after a reload: the page on show puts itself back as its first step began (the
  // brand step takes the logo and the colour away again). Its screen handed over its rewinder in this
  // same commit (a child's effects run before this one).
  const resumed = useRef(index)
  useEffect(() => {
    if (resumed.current !== null) rewinder.current?.(guideSteps[resumed.current].id)
  }, [])

  // A step back onto another page: that page's screen is not mounted yet, so the rewind waits until the
  // page is on show with its rewinder handed over (step 2's first step back to step 1's 下一步, D-58).
  // Not before: the page being left re-renders as the tour steps back, and its own rewinder must not
  // take a step of another page (the interview's first answer back to the brand step's 下一步, D-66).
  const pending = useRef<{ to: GuideRewindTo; path: string } | null>(null)

  // The story as it stood when each step on the shell was ready — its tip up, the AI's answer before it
  // complete (D-63): 返回 puts it back, so a step played again finds the conversation, the proposal and
  // the workflow as they were — and the shell's parts follow the step itself (`ShellTour`: the window
  // held open or shut, her words typed in again). Taken when the tip appears, not when the step begins:
  // a step begins as the click before it acts, with the AI's reply still on its way.
  const began = useRef(new Map<number, RuntimeState>())
  const celebrated = useRef(new Set<number>())
  const onReady = useCallback(() => {
    if (index === null) return
    // A big task of the tour is done (D-63): confetti, once the step after its click is ready — once per
    // time the step is reached (返回 and the click again celebrate again).
    if (guideSteps[index]?.celebrate && !celebrated.current.has(index)) {
      celebrated.current.add(index)
      celebrate()
    }
    if (guideSteps[index]?.sharp === undefined) return
    if (!began.current.has(index)) began.current.set(index, runtime.getState())
    bringIntoView(guideSteps[index])
  }, [index, runtime])
  useEffect(() => {
    if (index !== null) return
    began.current.clear()
    celebrated.current.clear()
  }, [index])

  const back = useCallback(() => {
    if (index === null) return
    const to: GuideRewindTo = index === 0 ? 'welcome' : guideSteps[index - 1].id
    const earlier = began.current.get(index - 1)
    // Reached again, the step celebrates again.
    celebrated.current.delete(index)
    if (earlier && guideSteps[index].sharp !== undefined) {
      // Forget this step's start: it begins afresh when it is reached again.
      began.current.delete(index)
      runtime.restore(earlier)
    }
    const before = guideSteps[Math.max(0, index - 1)]
    // Read after the restore: the step before may happen on a page the story makes (D-64).
    const path = stepPath(before, runtime.getState())
    // Before the first step there is the welcome: the tour waits until she closes it again.
    setIndex(index === 0 ? null : index - 1)
    if (path === pathname) {
      rewinder.current?.(to)
      return
    }
    // A screen of onboarding plays its step again once its page is on show (the effect below); the shell's
    // parts follow the step itself.
    if (before.sharp === undefined) pending.current = { to, path }
    navigate(path)
  }, [index, navigate, pathname, runtime])

  const onRewind = useCallback((rewind: ((to: GuideRewindTo) => void) | null) => {
    rewinder.current = rewind
  }, [])
  // The page arrived: its screen mounted in the same commit and has handed over its rewinder (a child's
  // effects run before this one).
  useEffect(() => {
    const waiting = pending.current
    if (!waiting || waiting.path !== pathname || !rewinder.current) return
    pending.current = null
    rewinder.current(waiting.to)
  }, [pathname])

  const guide = useMemo<Guide>(() => ({ step, start: () => setIndex(0), back, onRewind }), [step, back, onRewind])
  // 返回上一步 for the shell (D-71), stable across a step: the shell's parts follow the step itself, not each address.
  const latestBack = useRef(back)
  useEffect(() => {
    latestBack.current = back
  }, [back])
  const shellBack = useCallback(() => latestBack.current(), [])
  // What the step asks of the shell's own parts (D-63).
  const shellTour = useMemo<ShellTour | null>(
    () =>
      step?.sharp === undefined
        ? null
        : { back: shellBack, settings: step.settings, type: step.type, chat: step.chat, persistence: step.persistence },
    [step, shellBack],
  )

  // A step on the shell drives the page it happens on: she cannot follow a link herself (D-60). As the
  // step begins — not on every change of address: a click that is the step's target may itself leave the
  // page (全屏, 话题; D-64), and the step after it, which happens there, begins only after the click.
  const here = useRef(pathname)
  useEffect(() => {
    here.current = pathname
  }, [pathname])
  useEffect(() => {
    if (step?.sharp === undefined) return
    const path = stepPath(step, runtime.getState())
    if (path !== here.current) navigate(path)
  }, [step, navigate, runtime])
  useGuideBlur(step?.sharp, step?.blur === true)
  const proceed = useCallback(() => setIndex((at) => (at === null ? null : at + 1)), [])
  // 完成 on the last step (D-69): the tour is over — no lock, nothing held away, no place kept — and the
  // owner's words open over the page. Held in memory only, so a reload brings back neither.
  const [ended, setEnded] = useState(false)
  const finish = useCallback(() => {
    setIndex(null)
    setEnded(true)
  }, [])

  // The lock. Listening on the window, in the capture phase, it sees every event before the page does.
  const current = useRef(step)
  useEffect(() => {
    current.current = step
  }, [step])
  const running = step !== null
  useEffect(() => {
    if (!running) return
    // A press in what a step leaves open for pressing went through: its release will too.
    let pressed = false
    function stop(event: Event) {
      const where = event.target instanceof Element ? event.target : null
      if (event instanceof KeyboardEvent && event.key === 'Tab') return
      // A menu or a dialog the tour has opened (the ⋯ menu; 添加功能's dialog, D-58) stays usable — the
      // dialog's backdrop too, so a press outside closes it as the kit does (it covers 返回上一步).
      // Not on the shell (D-60): there only 继续 is free, and 功能设置's window waits with the rest — but for what the step leaves open.
      const onShell = current.current?.sharp !== undefined
      if (where?.closest(onShell ? '[data-guide-free]' : '[data-guide-free], [data-slot="dropdown-menu-content"], [data-slot="dialog-content"], [data-slot="dialog-overlay"]'))
        return
      // What the step leaves open (D-60 as amended): where only a press goes through, a drag works but a click
      // or a key does not — the held window's canvas pans, and no node opens. The release of a press that went
      // through goes through wherever it lands, or a drag let go outside the canvas would never end.
      const open = current.current?.open
      if (open?.use && where?.closest(open.use)) return
      if (open?.press && pressEvents.has(event.type) && where?.closest(open.press)) {
        pressed = true
        return
      }
      if (pressed && releaseEvents.has(event.type)) {
        if (event.type === 'mouseup') pressed = false
        return
      }
      const target = readyTarget(current.current)
      if (target && where && target.contains(where) && (current.current?.kind ?? 'click') === 'click') {
        // The page acts on the click first; then the tour moves on — from this step only: a click on a
        // label is followed by the click it forwards to its control (a colour on the brand step, D-66),
        // and that second click must not skip the next step.
        if (event.type === 'click') {
          const from = current.current?.id
          setTimeout(() => setIndex((at) => (at === null || guideSteps[at]?.id !== from ? at : at + 1)))
        }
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
      <ShellTourContext value={shellTour}>
        {/* Whether the tour is under way at all: the shell's 重新体验 waits until it is over (D-74). */}
        <TourRunningContext value={running}>
          {/* Before the screens: the toaster stays the root's last element (`RootLayout`); the tip portals to the body. */}
          <GuideTip step={step} onContinue={proceed} onFinish={finish} onReady={onReady} />
          <TourEndDialog open={ended} onClose={() => setEnded(false)} />
          {children}
        </TourRunningContext>
      </ShellTourContext>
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
 * whoever shows one says its words another way (a live region, a dialog's own text) —
 * unless it holds a control (`announced: false`, 继续 on the shell, D-60): then
 * the control is reachable and the words in it are hidden instead.
 */
export function PointingTip({
  find,
  side,
  hidden = true,
  children,
  ...data
}: {
  /** The element pointed at, or null while there is none ready. Called every frame. */
  find: () => HTMLElement | null
  side: 'top' | 'bottom' | 'left' | 'right'
  /** Whether the whole tooltip is hidden from assistive technology; false when it holds a control. */
  hidden?: boolean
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
      <TooltipContent side={side} aria-hidden={hidden ? 'true' : undefined} {...data}>
        {children}
      </TooltipContent>
    </Tooltip>,
    document.body,
  )
}

/**
 * The guide's words at the step's target, once it is ready (`PointingTip`).
 * The words reach assistive technology once, through a polite live region.
 * On the shell (D-60) a `continue` step's tip holds 继续 under the words —
 * on the tour's last step 完成, which ends it (D-69) — which takes focus when
 * the tip appears and is described by the live region. 返回 is no longer in
 * the tip: 返回上一步 stands at the header's end on every shell step, `hold`
 * steps included (D-71). A `hold` step shows nothing.
 */
function GuideTip({
  step,
  onContinue,
  onFinish,
  onReady,
}: {
  step: GuideStep | null
  onContinue: () => void
  /** 完成, in place of 继续 on the tour's last step (D-69). */
  onFinish: () => void
  /** The step's target is ready and its tip is up. */
  onReady: () => void
}) {
  const t = useT('onboarding')
  const said = useId()
  // 继续 takes focus once, when its tip appears; a stable callback, so a re-render does not focus it again.
  const focusOnShow = useCallback((button: HTMLButtonElement | null) => button?.focus({ preventScroll: true }), [])
  // Which step's target is ready: a step's own, never the one before it while the next is being found.
  const [readyFor, setReadyFor] = useState<string | null>(null)
  const ready = step !== null && readyFor === step.id
  const find = useCallback(() => readyTarget(step), [step])

  useEffect(() => {
    let frame = 0
    const watch = () => {
      const target = readyTarget(step)
      const rect = target?.getBoundingClientRect()
      setReadyFor(step && rect && rect.width > 0 && rect.height > 0 ? step.id : null)
      frame = requestAnimationFrame(watch)
    }
    watch()
    return () => cancelAnimationFrame(frame)
  }, [step])

  useEffect(() => {
    if (ready) onReady()
  }, [ready, onReady])

  const kind = step?.kind ?? 'click'
  const last = step !== null && step === guideSteps.at(-1)
  const words = step && ready && kind !== 'hold' ? t(step.say) : ''
  return (
    <>
      <p id={said} role="status" className="sr-only" data-guide-said="">
        {words}
      </p>
      {step && kind === 'click' && !step.sharp && (
        // Keyed by step: each step's tip is drawn afresh at its own target.
        <PointingTip key={step.id} find={find} side={step.side} data-guide-tip={step.id}>
          {t(step.say)}
        </PointingTip>
      )}
      {step?.sharp && kind !== 'hold' && (
        // Hidden from assistive technology unless it holds 继续: the live region says the words.
        <PointingTip key={step.id} find={find} side={step.side} hidden={kind !== 'continue'} data-guide-tip={step.id}>
          <div {...guideFree} className="flex flex-col items-start gap-2 py-1">
            {/* Seen, not read twice: the live region says them, and describes the buttons. */}
            <span aria-hidden="true">{t(step.say)}</span>
            {/*
              The tooltip is drawn in inverted colours, which the outlined button does not follow: on the page's
              own background, in the page's own text colour, it looks as it does anywhere else.
            */}
            {kind === 'continue' && (
              <div className="rounded-lg bg-background text-foreground">
                <Button size="sm" variant="secondary" aria-describedby={said} ref={focusOnShow} onClick={last ? onFinish : onContinue}>
                  {t(last ? 'guide.done' : 'guide.proceed')}
                </Button>
              </div>
            )}
          </div>
        </PointingTip>
      )}
    </>
  )
}

/**
 * 返回上一步 (D-57): at the bottom end corner beside the ⋯ button and frosted
 * like it — onboarding's one way back (D-57 as amended 2026-11-29). While the
 * tour runs it takes her back one step, which plays again; from the first
 * step, back to the welcome. Otherwise it does `fallback` (the step before);
 * with neither, there is no button.
 */
export function GuideBack({ fallback }: { fallback?: (() => void) | null }) {
  const t = useT('onboarding')
  const { step, back } = useGuide()
  const onBack = step ? back : fallback
  if (!onBack) return null
  return (
    <div {...guideFree} className="surface-frosted pointer-events-auto rounded-full bg-background p-1 ring-1 ring-foreground/10">
      <Button variant="ghost" onClick={onBack}>
        <Undo2Icon aria-hidden="true" />
        {t('guide.back')}
      </Button>
    </div>
  )
}
