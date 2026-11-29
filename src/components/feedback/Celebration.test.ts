import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setMediaQuery } from '@/test/match-media'
import { motion } from '@/tokens/generated/motion'

import { celebrate } from './Celebration'

// `celebrate` (D-63): two bursts of confetti on a canvas of its own — decorative, out of the way of
// every click, gone by itself after stagger + burst; nothing under reduced motion.

const drawn: string[] = []
const context = {
  scale: () => {},
  clearRect: () => {},
  save: () => {},
  restore: () => {},
  translate: () => {},
  rotate: () => {},
  fillRect: () => drawn.push(String(context.fillStyle)),
  fillStyle: '' as string,
  globalAlpha: 1,
}

beforeEach(() => {
  drawn.length = 0
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance'] })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
  document.documentElement.style.setProperty('--celebration-1', 'red')
  document.documentElement.style.setProperty('--celebration-2', 'blue')
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.querySelectorAll('[data-slot="celebration"]').forEach((canvas) => canvas.remove())
})

const canvas = () => document.querySelector<HTMLCanvasElement>('[data-slot="celebration"]')

describe('celebrate', () => {
  it('draws confetti in the token colours on a decorative canvas that takes no clicks, then removes it', () => {
    const before = document.activeElement
    act(() => celebrate())
    expect(canvas()).toHaveAttribute('aria-hidden', 'true')
    expect(canvas()).toHaveClass('pointer-events-none', 'fixed', 'inset-0')
    expect(document.activeElement).toBe(before)
    act(() => vi.advanceTimersByTime(motion.celebration.stagger))
    expect(drawn.length).toBeGreaterThan(0)
    expect(new Set(drawn)).toEqual(new Set(['red', 'blue']))
    act(() => vi.advanceTimersByTime(motion.celebration.burst + 100))
    expect(canvas()).toBeNull()
  })

  it('does nothing under reduced motion', () => {
    setMediaQuery('(prefers-reduced-motion: reduce)', true)
    act(() => celebrate())
    expect(canvas()).toBeNull()
  })
})
