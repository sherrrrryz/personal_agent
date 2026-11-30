import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setMediaQuery } from '@/test/match-media'
import { motion } from '@/tokens/generated/motion'

import { celebrate } from './Celebration'
import { bonePath, pawPath } from './paw-shapes'

// `celebrate` (D-63): two bursts of confetti on a canvas of its own — decorative, out of the way of
// every click, gone by itself after stagger + burst; nothing under reduced motion. The pieces are paw
// prints and bones (D-67).

const drawn: string[] = []
const shapes: string[] = []

/** jsdom has no Path2D: a stand-in that remembers its path. */
class FakePath2D {
  readonly path: string
  constructor(path: string) {
    this.path = path
  }
}
const context = {
  scale: () => {},
  clearRect: () => {},
  save: () => {},
  restore: () => {},
  translate: () => {},
  rotate: () => {},
  fill: (path: FakePath2D) => {
    drawn.push(String(context.fillStyle))
    shapes.push(path.path)
  },
  fillStyle: '' as string,
  globalAlpha: 1,
}

beforeEach(() => {
  drawn.length = 0
  shapes.length = 0
  vi.stubGlobal('Path2D', FakePath2D)
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance'] })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
  document.documentElement.style.setProperty('--celebration-1', 'red')
  document.documentElement.style.setProperty('--celebration-2', 'blue')
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.querySelectorAll('[data-slot="celebration"]').forEach((canvas) => canvas.remove())
})

const canvas = () => document.querySelector<HTMLCanvasElement>('[data-slot="celebration"]')

describe('celebrate', () => {
  it('draws paw and bone confetti in the token colours on a decorative canvas that takes no clicks, then removes it', () => {
    const before = document.activeElement
    act(() => celebrate())
    expect(canvas()).toHaveAttribute('aria-hidden', 'true')
    expect(canvas()).toHaveClass('pointer-events-none', 'fixed', 'inset-0')
    expect(document.activeElement).toBe(before)
    act(() => vi.advanceTimersByTime(motion.celebration.stagger))
    expect(drawn.length).toBeGreaterThan(0)
    expect(new Set(drawn)).toEqual(new Set(['red', 'blue']))
    expect(new Set(shapes)).toEqual(new Set([pawPath, bonePath]))
    act(() => vi.advanceTimersByTime(motion.celebration.burst + 100))
    expect(canvas()).toBeNull()
  })

  it('does nothing under reduced motion', () => {
    setMediaQuery('(prefers-reduced-motion: reduce)', true)
    act(() => celebrate())
    expect(canvas()).toBeNull()
  })
})
