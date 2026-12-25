import { AREAS, PEAKS, heightAt, project } from './terrain.js'
import { SKILL_LABELS } from '../lib/roles.js'

/*
  Draws the skill land on a canvas: coloured by height like a survey map, with contour
  lines, flags for roles and a trail to the matched one. Drag to turn it.
*/

const N = 68
const SEA = 0.07
const BANDS = [
  [0.07, [172, 212, 220]],
  [0.14, [232, 218, 170]],
  [0.3, [170, 196, 118]],
  [0.46, [104, 158, 100]],
  [0.62, [196, 156, 88]],
  [0.8, [150, 104, 76]],
  [9, [248, 245, 238]],
]
const INK = '#132a22'
const FLAG = '#e4572e'

const band = (h) => BANDS.findIndex(([limit]) => h < limit)

/** The part of a cell that stands above the waterline, as screen points. */
function aboveSea(c) {
  const out = []
  for (let e = 0; e < 4; e++) {
    const a = c[e]
    const b = c[(e + 1) % 4]
    if (a.h >= SEA) out.push([a.sx, a.sy])
    if (a.h >= SEA !== b.h >= SEA) {
      const t = (SEA - a.h) / (b.h - a.h)
      out.push([a.sx + (b.sx - a.sx) * t, a.sy + (b.sy - a.sy) * t])
    }
  }
  return out
}

export class MapCanvas {
  constructor(canvas, { reduced, onPick, centre }) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.reduced = reduced
    this.onPick = onPick
    this.centre = centre || (() => ({ x: 0.5, y: 0.54, size: 1 }))
    this.scores = Object.fromEntries(AREAS.map((a) => [a, 0]))
    this.goal = { ...this.scores }
    this.data = { flags: [], focus: null, ghost: null, trail: false, labels: true }
    this.turn = -0.32
    this.trailShare = 0
    this.hits = []
    this.hover = null
    this.drag = null
    this.raf = 0
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.cancel)
  }

  set(data) {
    if (data.focus !== this.data.focus || data.trail !== this.data.trail) this.trailShare = 0
    this.data = { ...this.data, ...data }
    if (data.scores) this.goal = Object.fromEntries(AREAS.map((a) => [a, data.scores[a] || 0]))
    if (this.reduced) {
      this.scores = { ...this.goal }
      this.trailShare = 1
    }
    this.wake()
  }

  rotate(by) {
    this.turn += by
    this.wake()
  }

  resize() {
    const box = this.canvas.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    this.width = box.width
    this.height = box.height
    this.canvas.width = Math.round(box.width * ratio)
    this.canvas.height = Math.round(box.height * ratio)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.wake()
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.canvas.removeEventListener('pointerdown', this.down)
    this.canvas.removeEventListener('pointermove', this.move)
    this.canvas.removeEventListener('pointerup', this.up)
    this.canvas.removeEventListener('pointercancel', this.cancel)
  }

  local(e) {
    const box = this.canvas.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  flagUnder(point) {
    return this.hits.find((h) => point.x >= h.x1 && point.x <= h.x2 && point.y >= h.y1 && point.y <= h.y2)
  }

  down = (e) => {
    const at = this.local(e)
    this.drag = { x: at.x, turn: this.turn, moved: false }
    this.canvas.setPointerCapture(e.pointerId)
  }

  move = (e) => {
    const at = this.local(e)
    if (this.drag) {
      if (Math.abs(at.x - this.drag.x) > 4) this.drag.moved = true
      this.turn = this.drag.turn + (at.x - this.drag.x) * 0.008
      this.wake()
    } else {
      const hit = this.flagUnder(at)
      this.canvas.style.cursor = hit && this.onPick ? 'pointer' : 'grab'
      if ((hit?.slug || null) !== this.hover) {
        this.hover = hit?.slug || null
        this.wake()
      }
    }
  }

  // the browser took the touch over to scroll the page: that is not a tap
  cancel = () => {
    this.drag = null
  }

  up = (e) => {
    if (this.drag && !this.drag.moved && this.onPick) {
      const hit = this.flagUnder(this.local(e))
      if (hit) this.onPick(hit.slug)
    }
    this.drag = null
  }

  wake() {
    if (!this.raf && this.width) this.raf = requestAnimationFrame(this.tick)
  }

  tick = () => {
    this.raf = 0
    let busy = false
    for (const area of AREAS) {
      const d = this.goal[area] - this.scores[area]
      if (Math.abs(d) > 0.4) {
        this.scores[area] += d * 0.13
        busy = true
      } else this.scores[area] = this.goal[area]
    }
    if (this.data.trail && this.trailShare < 1) {
      this.trailShare = Math.min(1, this.trailShare + 0.018)
      busy = true
    }
    this.draw()
    if (busy) this.wake()
  }

  get view() {
    const at = this.centre(this.width, this.height)
    const scale = Math.min(this.width * 0.46, this.height * 0.66) * at.size
    return { turn: this.turn, scale, cx: this.width * at.x, cy: this.height * at.y }
  }

  draw() {
    const { ctx, data } = this
    const view = this.view
    ctx.clearRect(0, 0, this.width, this.height)

    const points = []
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const x = (i / N) * 2 - 1
        const y = (j / N) * 2 - 1
        const h = heightAt(x, y, this.scores)
        points.push({ x, y, h, ...project(x, y, h * 0.62, view) })
      }
    }
    const at = (i, j) => points[j * (N + 1) + i]

    // the sea is one smooth disc; land is drawn over it, cut exactly at the waterline
    ctx.fillStyle = 'rgb(172,212,220)'
    ctx.beginPath()
    ctx.ellipse(view.cx, view.cy, view.scale * 0.99, view.scale * 0.99 * 0.56, 0, 0, Math.PI * 2)
    ctx.fill()

    const cells = []
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
        if (c.every((p) => p.h < SEA)) continue
        cells.push({ c, depth: (c[0].depth + c[2].depth) / 2 })
      }
    }
    cells.sort((a, b) => a.depth - b.depth)

    for (const { c } of cells) {
      const h = (c[0].h + c[1].h + c[2].h + c[3].h) / 4
      // light from the north-west
      const slope = (c[0].h - c[1].h + (c[0].h - c[3].h)) * 4.6
      const light = Math.max(0.72, Math.min(1.16, 1 - slope))
      const [r, g, b] = BANDS[Math.max(1, band(h))][1]
      const colour = `rgb(${(r * light) | 0},${(g * light) | 0},${(b * light) | 0})`
      const shape = aboveSea(c)
      ctx.beginPath()
      ctx.moveTo(shape[0][0], shape[0][1])
      for (let k = 1; k < shape.length; k++) ctx.lineTo(shape[k][0], shape[k][1])
      ctx.closePath()
      ctx.fillStyle = colour
      ctx.strokeStyle = colour
      ctx.lineWidth = 0.7
      ctx.fill()
      ctx.stroke()
      this.contour(c)
    }

    if (data.ghost) this.drawGhost(data.ghost, view)
    if (data.trail && data.focus) this.drawTrail(view)
    this.placed = []
    this.drawFlags(view)
    const chosen = this.hits.find((h) => h.slug === data.focus)
    if (chosen) this.placed.push(this.box(chosen.name, ...chosen.tip, true).rect)
    if (data.labels) this.drawLabels(view)
    this.drawNames()
  }

  /** Where a height line crosses this cell, draw it. */
  contour(c) {
    const { ctx } = this
    for (let k = 1; k < 6; k++) {
      const level = BANDS[k - 1][0]
      const cross = []
      for (let e = 0; e < 4; e++) {
        const a = c[e]
        const b = c[(e + 1) % 4]
        if (a.h < level === b.h < level) continue
        const t = (level - a.h) / (b.h - a.h)
        cross.push([a.sx + (b.sx - a.sx) * t, a.sy + (b.sy - a.sy) * t])
      }
      if (cross.length < 2) continue
      ctx.beginPath()
      ctx.moveTo(...cross[0])
      ctx.lineTo(...cross[1])
      ctx.strokeStyle = 'rgba(19,42,34,.34)'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
  }

  /** The shape a role asks for, as a wire net over the land. */
  drawGhost(scores, view) {
    const { ctx } = this
    ctx.save()
    ctx.strokeStyle = 'rgba(190,44,104,.85)'
    ctx.lineWidth = 1
    const steps = 22
    for (const along of [0, 1]) {
      for (let j = 0; j <= steps; j++) {
        const b = (j / steps) * 2 - 1
        ctx.beginPath()
        let pen = false
        for (let i = 0; i <= steps * 2; i++) {
          const a = i / steps - 1
          const x = along ? b : a
          const y = along ? a : b
          const h = heightAt(x, y, scores)
          if (h < 0.09 || x * x + y * y > 0.96) {
            pen = false
            continue
          }
          const p = project(x, y, h * 0.62, view)
          if (pen) ctx.lineTo(p.sx, p.sy)
          else ctx.moveTo(p.sx, p.sy)
          pen = true
        }
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  drawTrail(view) {
    const { ctx, data } = this
    const flag = data.flags.find((f) => f.slug === data.focus)
    if (!flag) return
    // base camp is on whichever shore faces the reader
    const base = { x: Math.sin(this.turn) * 0.93, y: Math.cos(this.turn) * 0.93 }
    const dx = flag.x - base.x
    const dy = flag.y - base.y
    const steps = 70
    ctx.save()
    ctx.strokeStyle = FLAG
    ctx.lineWidth = 3.5
    ctx.lineCap = 'round'
    ctx.setLineDash([7, 7])
    ctx.beginPath()
    for (let i = 0; i <= steps * this.trailShare; i++) {
      const t = i / steps
      const bend = Math.sin(t * Math.PI * 3) * 0.09 * (1 - t)
      const x = base.x + dx * t - dy * bend
      const y = base.y + dy * t + dx * bend
      const p = project(x, y, heightAt(x, y, this.scores) * 0.62 + 0.012, view)
      if (i) ctx.lineTo(p.sx, p.sy)
      else ctx.moveTo(p.sx, p.sy)
    }
    ctx.stroke()
    ctx.setLineDash([])
    const camp = project(base.x, base.y, heightAt(base.x, base.y, this.scores) * 0.62, view)
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.moveTo(camp.sx - 11, camp.sy + 4)
    ctx.lineTo(camp.sx, camp.sy - 13)
    ctx.lineTo(camp.sx + 11, camp.sy + 4)
    ctx.closePath()
    ctx.fill()
    this.tag('You are here', camp.sx, camp.sy + 18)
    ctx.restore()
  }

  drawFlags(view) {
    const { ctx, data } = this
    this.hits = []
    const flags = data.flags
      .map((f) => ({ ...f, p: project(f.x, f.y, heightAt(f.x, f.y, this.scores) * 0.62, view) }))
      .sort((a, b) => (a.slug === data.focus) - (b.slug === data.focus) || a.p.depth - b.p.depth)
    for (const flag of flags) {
      const on = flag.slug === data.focus
      const tall = on ? 54 : 22
      const { sx, sy } = flag.p
      ctx.strokeStyle = INK
      ctx.lineWidth = on ? 2.5 : 1.5
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx, sy - tall)
      ctx.stroke()
      ctx.fillStyle = on ? FLAG : '#fffdf6'
      ctx.beginPath()
      ctx.moveTo(sx, sy - tall)
      ctx.lineTo(sx + (on ? 24 : 13), sy - tall + (on ? 8 : 5))
      ctx.lineTo(sx, sy - tall + (on ? 16 : 10))
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.arc(sx, sy, on ? 4 : 2.5, 0, Math.PI * 2)
      ctx.fill()
      this.hits.push({ slug: flag.slug, name: flag.name, tip: [sx, sy - tall - 14], x1: sx - 9, x2: sx + (on ? 26 : 22), y1: sy - tall - 6, y2: sy + 6 })
      this.placed.push([sx - 4, sy - tall, sx + (on ? 26 : 15), sy + 3])
    }
  }

  /** Flag names go on last so nothing covers them: the chosen one, and the one under the pointer. */
  drawNames() {
    for (const hit of this.hits) {
      if (hit.slug === this.data.focus) this.tag(hit.name, ...hit.tip, true)
      else if (hit.slug === this.hover) this.tag(hit.name, ...hit.tip)
    }
  }

  drawLabels(view) {
    for (const area of AREAS) {
      const score = this.scores[area]
      if (score < 1) continue
      const peak = PEAKS[area]
      const p = project(peak.x, peak.y, heightAt(peak.x, peak.y, this.scores) * 0.62, view)
      const text = `${SKILL_LABELS[area]} ${Math.round(this.goal[area])}`
      const free = [0, -22, -44, 24, 46].find((dy) => {
        const [x1, y1, x2, y2] = this.box(text, p.sx, p.sy - 10 + dy).rect
        return !this.placed.some(([a1, b1, a2, b2]) => x1 < a2 && x2 > a1 && y1 < b2 && y2 > b1)
      })
      const y = p.sy - 10 + (free ?? 0)
      this.placed.push(this.box(text, p.sx, y).rect)
      this.tag(text, p.sx, y)
    }
  }

  box(text, x, y, strong) {
    const small = this.width < 560
    this.ctx.font = `${strong ? 700 : 600} ${strong ? (small ? 12 : 14) : small ? 10 : 12}px 'Outfit Variable', sans-serif`
    const w = this.ctx.measureText(text).width + (strong ? 20 : 14)
    const h = strong ? 26 : small ? 17 : 20
    const left = Math.max(2, Math.min(this.width - w - 2, x - w / 2))
    return { left, y, w, h, rect: [left, y - h / 2, left + w, y + h / 2] }
  }

  tag(text, x, y, strong = false) {
    const { ctx } = this
    const { left, w, h } = this.box(text, x, y, strong)
    ctx.fillStyle = strong ? INK : 'rgba(255,253,246,.93)'
    ctx.beginPath()
    ctx.roundRect(left, y - h / 2, w, h, h / 2)
    ctx.fill()
    ctx.fillStyle = strong ? '#fffdf6' : INK
    ctx.textBaseline = 'middle'
    ctx.fillText(text, left + (strong ? 10 : 7), y + 0.5)
  }
}
