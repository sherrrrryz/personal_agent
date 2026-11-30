import { prefersReducedMotion } from '@/lib/reduced-motion'
import { motion } from '@/tokens/generated/motion'

import { bonePath, pawPath, shapeGrid } from './paw-shapes'

// The confetti's colours: the semantic roles `color.celebration-1` … `-6`, read from the page's custom
// properties (bright hues of their own, the same in both modes).
const colorRoles = ['--celebration-1', '--celebration-2', '--celebration-3', '--celebration-4', '--celebration-5', '--celebration-6'] as const

// The burst's shape, in the physics' own terms — counts, directions and fractions of the window, not visual
// sizes: a piece's size comes from the spacing scale (`--spacing`), its colour from the tokens above.
// The pieces are small paw prints and bones (D-67, owner: "按方案做"): every `boneEvery`-th piece is a bone.
const piecesPerBurst = 110
const boneEvery = 3
/** Launch speed, in window heights per second: the slowest and the fastest piece. */
const launch = { min: 0.9, max: 1.6 }
/** Fall, in window heights per second squared. */
const gravity = 1.6
/** How much of its speed a piece keeps each second (air drag). */
const keep = 0.35
/** Each burst fires from a lower corner, up and inwards, spread around this angle from the vertical (radians). */
const aim = { tilt: Math.PI / 5, spread: Math.PI / 4 }

type Piece = {
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  /** How many spacing steps across the piece is drawn (its shape is on a `shapeGrid` grid). */
  size: number
  shape: 'paw' | 'bone'
  color: string
  /** Milliseconds after the celebration starts. */
  born: number
}

/** One step of the spacing scale in CSS pixels: what a piece is sized from. */
function spacingUnit(styles: CSSStyleDeclaration): number {
  const spacing = styles.getPropertyValue('--spacing').trim()
  const rem = parseFloat(spacing)
  return spacing.endsWith('rem') ? rem * parseFloat(styles.fontSize) : rem
}

/**
 * A short celebration (D-63; owner: "这三个大任务每个大任务完成成功后都需要有一个撒花庆祝动效，就放在用户点击动作之后"):
 * two bursts of confetti — small paw prints and bones (D-67) — from the lower corners of the window, the second `motion.celebration.stagger`
 * after the first, each living `motion.celebration.burst` and fading over its last third — about 1.7 s in
 * all — then gone. Drawn on a canvas of its own laid over the whole window: decorative (`aria-hidden`),
 * it takes no pointer events and no focus, and blocks nothing. Under reduced motion it does nothing: the
 * words that say the task is done stand on their own. Safe to call anywhere; calling it again while one
 * plays starts another over it.
 */
export function celebrate(): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return
  const canvas = document.createElement('canvas')
  const context = canvas.getContext?.('2d')
  if (!context) return
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.slot = 'celebration'
  // Over everything the page stacks (the guide's tip stands at `z-70`), and never in the way of a click.
  canvas.className = 'pointer-events-none fixed inset-0 z-80'
  // A canvas holds no text: its shape is the whole window (a replaced element takes no size from `inset`).
  canvas.style.inlineSize = '100%'
  canvas.style.blockSize = '100%'
  document.body.append(canvas)

  const styles = getComputedStyle(document.documentElement)
  const colors = colorRoles.map((role) => styles.getPropertyValue(role).trim()).filter((value) => value !== '')
  const unit = spacingUnit(styles)
  const width = window.innerWidth
  const height = window.innerHeight
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  context.scale(ratio, ratio)

  const pieces: Piece[] = []
  for (const [burst, side] of [
    [0, 1],
    [1, -1],
  ] as const) {
    for (let index = 0; index < piecesPerBurst; index += 1) {
      const direction = side * (aim.tilt + (Math.random() - 0.5) * aim.spread)
      const speed = height * (launch.min + Math.random() * (launch.max - launch.min))
      pieces.push({
        x: side === 1 ? 0 : width,
        y: height,
        vx: Math.sin(direction) * speed,
        vy: -Math.cos(direction) * speed,
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * Math.PI * 4,
        size: unit * (3 + Math.random()),
        shape: index % boneEvery === 0 ? 'bone' : 'paw',
        color: colors[index % Math.max(colors.length, 1)] ?? 'currentColor',
        born: burst * motion.celebration.stagger,
      })
    }
  }

  const shapes = { paw: new Path2D(pawPath), bone: new Path2D(bonePath) }
  const life = motion.celebration.burst
  const end = motion.celebration.stagger + life
  let start: number | null = null
  let last = 0
  const draw = (now: number) => {
    start ??= now
    const elapsed = now - start
    const step = Math.min((now - (last || now)) / 1000, 0.05)
    last = now
    context.clearRect(0, 0, width, height)
    for (const piece of pieces) {
      const age = elapsed - piece.born
      if (age < 0 || age > life) continue
      const drag = Math.pow(keep, step)
      piece.vx *= drag
      piece.vy = piece.vy * drag + height * gravity * step
      piece.x += piece.vx * step
      piece.y += piece.vy * step
      piece.angle += piece.spin * step
      context.globalAlpha = Math.min(1, (life - age) / (life / 3))
      context.fillStyle = piece.color
      context.save()
      context.translate(piece.x, piece.y)
      context.rotate(piece.angle)
      context.scale(piece.size / shapeGrid, piece.size / shapeGrid)
      context.translate(-shapeGrid / 2, -shapeGrid / 2)
      context.fill(shapes[piece.shape])
      context.restore()
    }
    if (elapsed < end) requestAnimationFrame(draw)
    else canvas.remove()
  }
  requestAnimationFrame(draw)
}
