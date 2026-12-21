import { clamp, ease, pt, type Point, type Rig } from './geometry.ts'
import { SHOT_LIFETIME, drawShot, random, shoot, weave, type Shot } from './silk.ts'
import { SceneLight } from './light.ts'
import { drawSuit } from './suit.ts'
import { rigCenter } from './demo.ts'
import type { Action } from './motion.ts'
type C = CanvasRenderingContext2D

export class Effects {
  private shots: Shot[] = []
  private lastChange = -Infinity
  private putOn = false
  private particles = Array.from({ length: 98 }, () => {
    const a = Math.random() * Math.PI * 2
    return {
      x: Math.cos(a),
      y: Math.sin(a),
      scale: 0.24 + Math.random(),
      color: ['#ad2520', '#fff', '#ffbf85', '#a8c3db'][Math.floor(Math.random() * 4)],
    }
  })
  private since = -Infinity
  private strip = document.createElement('canvas')
  private firstJet = false
  private light?: SceneLight
  begin(action: Action, rig: Rig, side: number, t: number, w: number, h: number) {
    if (action === 'weave') this.since = t
    if (action === 'fire' && rig.hands[side].length) {
      this.shots.push(shoot(rig.hands[side], side, w, h, t))
      this.firstJet = true
    }
    if (action === 'suit' || action === 'reset') {
      this.lastChange = t
      this.putOn = action === 'suit'
      this.shots = []
    }
  }
  render(c: C, rig: Rig, now: number, suited: boolean, weaving: boolean, demo: boolean, fx: boolean) {
    const { width: w, height: h } = c.canvas
    const center = rigCenter(rig, w, h)
    const elapsed = now - this.lastChange
    const anim = elapsed < 660
    const k = h / 720
    if (demo && (!suited || anim)) drawSuit(c, rig, true)
    if (suited || anim) {
      const v = ease(elapsed / 550)
      const threshold = this.putOn ? 1 - v : v
      const y = h * (threshold * 1.45 - 0.22)
      if (anim) {
        c.save()
        c.beginPath()
        c.moveTo(0, y + 0.16 * h)
        c.lineTo(w, y - 0.16 * h)
        c.lineTo(w, h)
        c.lineTo(0, h)
        c.clip()
      }
      if (demo) drawSuit(c, rig)
      else (this.light ??= new SceneLight()).render(c, rig, now)
      if (anim) {
        c.restore()
        c.save()
        c.translate(w / 2, y)
        c.rotate(-Math.atan((0.32 * h) / w))
        const g = c.createLinearGradient(0, -66 * k, 0, 66 * k)
        g.addColorStop(0, '#e6e7eb00')
        g.addColorStop(0.47, '#a84c3099')
        g.addColorStop(0.5, '#fff6fc')
        g.addColorStop(0.54, '#9bc6dc99')
        g.addColorStop(1, '#bfdbef00')
        c.fillStyle = g
        c.fillRect(-w, -66 * k, 2 * w, 132 * k)
        c.restore()
        if (fx) this.burst(c, center, elapsed / 660)
      }
    }
    if (weaving) weave(c, rig.hands, now / 1000, 0.38 + 0.62 * ease((now - this.since) / 65))
    this.shots = this.shots.filter((shot) => now - shot.born < SHOT_LIFETIME)
    for (const shot of this.shots) drawShot(c, shot, rig.hands[shot.side], now)
    if (this.firstJet && this.shots.length) {
      this.firstJet = false
      performance.clearMarks('webshift:cast')
      performance.mark('webshift:cast')
    }
    if (fx && anim) this.glitch(c, now, Math.sin((elapsed / 660) * Math.PI))
    if (fx && anim && suited) {
      c.save()
      for (const p of this.particles.slice(0, 32)) {
        const x = center.x + p.x * w * 0.49 * p.scale + 15 * Math.sin(now * 0.001 + p.y * 10)
        const y = ((p.y + 1.5) * h + 1e5 * h - now * 0.028 * p.scale * k) % h
        c.globalAlpha = 0.24 + 0.23 * Math.sin(p.x * 11 + now * 0.003)
        c.fillStyle = p.color
        c.fillRect(x, y, 2 * k * p.scale, 4 * k * p.scale)
      }
      c.restore()
    }
  }
  private burst(c: C, p: Point, v: number) {
    const { width: w, height: h } = c.canvas
    const f = Math.sin(v * Math.PI),
      radius = Math.min(w, h) * (this.putOn ? 1 - (1 - v) ** 2 : v) * 0.9
    c.save()
    c.globalAlpha = f
    c.translate(p.x, p.y)
    for (const s of this.particles) {
      const r = radius * s.scale
      const z = pt(s.x * r * 1.4, s.y * r)
      c.fillStyle = s.color
      c.beginPath()
      c.moveTo(z.x, z.y)
      c.lineTo(z.x + 3 * s.y, z.y - 3 * s.x)
      c.lineTo(z.x + s.x * radius * 0.12, z.y + s.y * radius * 0.12)
      c.fill()
    }
    c.restore()
  }
  private glitch(c: C, t: number, f: number) {
    const { width: w, height: h } = c.canvas,
      rnd = random(Math.floor(t / 56))
    const buf = this.strip
    if (buf.width !== w || buf.height !== Math.ceil(h * 0.045)) {
      buf.width = w
      buf.height = Math.ceil(h * 0.045)
    }
    const b = buf.getContext('2d')
    if (!b) return
    c.save()
    c.globalAlpha = clamp(f * 0.84)
    for (let i = 0; i < 8; i++) {
      const dy = rnd() * (h - buf.height),
        hh = (0.08 + rnd() * 0.9) * buf.height
      b.drawImage(c.canvas, 0, dy, w, hh, 0, 0, w, hh)
      const dx = (rnd() - 0.5) * w * 0.022 * f
      c.drawImage(buf, 0, 0, w, hh, dx, dy, w, hh)
      c.fillStyle = i % 2 ? '#ff404024' : '#82abcf23'
      c.fillRect(rnd() * w, dy, rnd() * w * 0.33, hh * 0.22)
    }
    c.restore()
  }
}
