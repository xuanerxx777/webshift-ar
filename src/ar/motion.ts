import { clamp, dist, mix, valid, emptyRig, lerp, type Point, type Rig, type Result } from './geometry.ts'

export type Sign = 'cast' | 'fist' | 'open' | 'other'
export type Action = 'weave' | 'suit' | 'fire' | 'reset'
export const actions: Action[] = ['weave', 'suit', 'fire', 'reset']

function span(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0))
}
// Measure joint extension independently of screen orientation or hand scale.
export function classify(p: Point[]): Sign {
  if (p.length !== 21) return 'other'
  const palm = span(p[0], p[9]) || 1
  const fingers = [5, 9, 13, 17].map((i) => {
    const reach =
      span(p[i], p[i + 3]) / (span(p[i], p[i + 1]) + span(p[i + 1], p[i + 2]) + span(p[i + 2], p[i + 3]) || 1)
    const outward = (span(p[0], p[i + 3]) - span(p[0], p[i + 1])) / palm
    return reach > 0.81 && outward > 0.075 ? 1 : reach < 0.76 || outward < -0.002 ? -1 : 0
  })
  const [index, middle, ring, pinky] = fingers
  if (index === 1 && pinky === 1 && middle < 1 && ring < 1 && middle + ring < 0) return 'cast'
  if (fingers.filter((v) => v < 0).length >= 3 && !fingers.includes(1)) return 'fist'
  if (fingers.filter((v) => v > 0).length >= 3) return 'open'
  return 'other'
}

// In a definite cast, two fingers extend beyond their PIP joints while
// both middle fingertips retract firmly into the palm.
function decisive(p: Point[]) {
  if (p.length !== 21) return false
  const palm = span(p[0], p[9]) || 1
  const extension = (tip: number) => (span(p[0], p[tip]) - span(p[0], p[tip - 2])) / palm
  return extension(8) > 0.23 && extension(20) > 0.16 && extension(12) < -0.085 && extension(16) < -0.085
}
class Filter {
  points: Point[] = []
  seen = -Infinity
  private from: Point[] = []
  private interval = 0
  update(points: Point[], t: number, scale: number, fast = false) {
    if (!points.length) return
    const dt = clamp(t - this.seen, 10, 240)
    this.from = this.points
    this.interval = dt > 200 ? 0 : fast ? clamp(dt * 0.24, 5, 19) : clamp(dt * 0.42, 12, 39)
    this.points = points.map((p, i) => {
      const prev = this.points[i]
      if (!prev || dt > 200 || !valid(prev, 0.25) || !valid(p, 0.25)) return p
      // Velocity-adaptive low-pass. Stay still at rest, catch up on quick swings.
      const speed = (dist(p, prev) * 1000) / (scale * dt)
      const k = 1 - Math.exp(-Math.min(68, dt) * 0.006283 * (2.1 + clamp(speed * (fast ? 29 : 15), 0, 20)))
      return { ...mix(prev, p, k), z: lerp(prev.z ?? 0, p.z ?? 0, k), visibility: p.visibility }
    })
    this.seen = t
  }
  get(t: number, ttl: number, animate = false) {
    const age = t - this.seen
    if (age > ttl) return []
    if (!animate || !this.interval || age >= this.interval || this.from.length !== this.points.length)
      return this.points
    // Keep render cadence separate from model cadence, with a short ease-out.
    const alpha = 1 - (1 - clamp(age / this.interval)) ** 2
    return this.points.map((p, i) => {
      const old = this.from[i]
      return valid(old, 0.25) && valid(p, 0.25) ? { ...p, ...mix(old, p, alpha) } : p
    })
  }
}

export class Skeleton {
  body = new Filter()
  face = new Filter()
  hands = [new Filter(), new Filter()]
  certain = [false, false]
  signs: Sign[] = ['other', 'other']
  update(data: Result, project: (p: Point) => Point, t: number, scale: number) {
    if (data.pose) this.body.update(data.pose.map(project), t, scale)
    if (data.face) this.face.update(data.face.map(project), t, scale)
    const pose = this.body.get(t, 260)
    const incoming = data.hands
      .slice(0, 2)
      .map((h) => ({
        points: h.points.map(project),
        sign: classify(h.world ?? h.points),
        strong: decisive(h.world ?? h.points),
      }))
    if (!incoming.length) return
    // Slots correspond to anatomical pose wrists, never to detection order.
    const cost = (i: number, j: number) => {
      const p = incoming[i].points[0],
        anchor = pose[15 + j],
        prev = this.hands[j].get(t, 240)[0]
      return (
        (valid(anchor, 0.34) ? dist(p, anchor) : scale * 0.25) + (prev ? dist(prev, p) * 0.78 : scale * 0.2)
      )
    }
    const swap = cost(0, 0) + (incoming[1] ? cost(1, 1) : 0) > cost(0, 1) + (incoming[1] ? cost(1, 0) : 0)
    incoming.forEach((h, i) => {
      const slot = swap ? 1 - i : i
      this.hands[slot].update(h.points, t, scale * 0.56, true)
      this.signs[slot] = h.sign
      this.certain[slot] = h.strong
    })
  }
  read(t: number, animate = false): Rig {
    return {
      pose: this.body.get(t, 310, animate),
      face: this.face.get(t, 250, animate),
      hands: [this.hands[0].get(t, 170, animate), this.hands[1].get(t, 170, animate)],
    }
  }
  observations(t: number): Sign[] {
    return this.hands.map((h, i) => (t - h.seen < 110 ? this.signs[i] : 'other'))
  }
}

export function raised(r: Rig, signs: Sign[], height: number) {
  const { pose, hands } = r
  return (
    hands.every((h, i) => {
      if (h.length !== 21 || signs[i] === 'fist' || signs[i] === 'cast') return false
      const shoulder = pose[11 + i]
      const target = valid(shoulder) ? shoulder.y + height * 0.06 : height * 0.63
      return h[9].y < target && Math.min(h[8].y, h[12].y, h[16].y) < target - height * 0.05
    }) && dist(hands[0][9], hands[1][9]) > height * 0.18
  )
}

export class Gestures {
  suited = false
  weaving = false
  progress = 0
  private raiseAt = -1
  private lastRaise = -Infinity
  private fistAt = -1
  private lastFist = -Infinity
  private fistSide = -1
  private castAt = -1
  private castSide = -1
  private lastCast = -Infinity
  private locked = false
  private cooldown = 0
  step(
    signs: Sign[],
    up: boolean,
    t: number,
    certain: boolean[] = [],
  ): { action: Action; side: number } | undefined {
    if (up) {
      if (this.raiseAt < 0) this.raiseAt = t
      this.lastRaise = t
    } else this.raiseAt = -1
    const start =
      up && !this.weaving && (signs.filter((s) => s === 'open').length === 2 || t - this.raiseAt >= 32)
    if (start) this.weaving = true
    else if (t - this.lastRaise > 115 || signs.includes('cast') || signs.includes('fist'))
      this.weaving = false
    const fist = signs.indexOf('fist')
    if (fist !== -1 && this.suited && t >= this.cooldown) {
      if (this.fistAt < 0 || this.fistSide !== fist) {
        this.fistAt = t
        this.fistSide = fist
      }
      this.lastFist = t
      this.progress = clamp((t - this.fistAt) / 1000)
      if (this.progress === 1) {
        this.suited = false
        this.progress = 0
        this.fistAt = -1
        this.cooldown = t + 700
        this.locked = true
        this.lastCast = t
        return { action: 'reset', side: fist }
      }
    } else if (t - this.lastFist > 115) {
      this.fistAt = -1
      this.progress = 0
    }
    const cast = signs.indexOf('cast')
    if (cast === -1) {
      if ((signs.includes('open') && t - this.lastCast >= 45) || t - this.lastCast > 145) {
        this.locked = false
        this.castAt = -1
      }
    } else {
      this.lastCast = t
      if (cast !== this.castSide || this.castAt < 0) {
        this.castAt = t
        this.castSide = cast
      }
      if (
        !this.locked &&
        t - this.castAt >= (this.suited ? (certain[cast] ? 0 : 16) : 65) &&
        t >= this.cooldown &&
        this.progress === 0
      ) {
        const action = this.suited ? 'fire' : 'suit'
        this.locked = true
        this.suited = true
        this.weaving = false
        this.cooldown = t + (action === 'fire' ? 210 : 545)
        return { action, side: cast }
      }
    }
    if (start) return { action: 'weave', side: 0 }
  }
}

export function fallbackPose(r: Rig): Rig {
  if (valid(r.pose[11]) && valid(r.pose[12])) return r
  if (!r.face.length) return r
  const [a, b, top, chin] = r.face,
    w = dist(a, b) * 1.32,
    h = dist(top, chin)
  const pose = emptyRig().pose
  pose[11] = { x: chin.x + Math.sign(a.x - b.x) * w, y: chin.y + h * 0.39 }
  pose[12] = { x: chin.x - Math.sign(a.x - b.x) * w, y: chin.y + h * 0.39 }
  return { ...r, pose }
}
