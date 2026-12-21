import { add, sub, unit, mix, perp, dist, pt, clamp, ease, type Point } from './geometry.ts'

type C = CanvasRenderingContext2D
const tau = Math.PI * 2
export function random(seed: number) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}
function glint(c: C, p: Point, r: number) {
  const gradient = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
  gradient.addColorStop(0, '#ffffff')
  gradient.addColorStop(0.18, '#e8f6ffb0')
  gradient.addColorStop(1, '#eaf6ff00')
  c.fillStyle = gradient
  c.fillRect(p.x - r, p.y - r, 2 * r, 2 * r)
}
function arc(c: C, a: Point, b: Point, m: Point, color: string, w: number) {
  c.beginPath()
  c.moveTo(a.x, a.y)
  c.quadraticCurveTo(m.x, m.y, b.x, b.y)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
const silver = ['#cedeeb', '#e3eff6', '#ecf5ff', '#ffffff', '#c2ccd6']
// Bundle of variable-tension filaments. Reuse the same curve for the cross-links.
function strand(a: Point, b: Point, sag: number, seed: number, time: number, k: number) {
  const n = perp(unit(sub(b, a)))
  return (u: number, f = 0) => {
    const belly = Math.sin(Math.PI * u)
    const p = mix(a, b, u)
    p.y += 4 * u * (1 - u) * sag
    const swing = Math.sin(2.1 * time + seed + u * 5) * 2.9 + Math.sin(time * 4 + u * 14 + seed) * 1.4
    return add(
      p,
      n,
      belly *
        k *
        (swing +
          f * (3.2 + 1.4 * Math.sin(u * 12 + seed + time * 2)) +
          Math.sin(f * 4 + u * 20 + seed) * Math.abs(f) * 1.6),
    )
  }
}
function bundle(c: C, curve: ReturnType<typeof strand>, k: number, seed: number, time: number) {
  const n = 24
  c.lineJoin = 'round'
  for (let f = -3; f <= 3; f++) {
    if (f === 0) continue
    c.beginPath()
    for (let i = 0; i <= n; i++) {
      const p = curve(i / n, f * 0.46)
      c.lineTo(p.x, p.y)
    }
    c.lineWidth = k * (f === 1 ? 1.25 : 0.44 + Math.abs(f) * 0.11)
    c.strokeStyle = f === 1 ? '#ddebffed' : f < 0 ? '#bccff6ad' : '#f1faffdb'
    c.stroke()
  }
  const edge: Point[] = []
  const normal = perp(unit(sub(curve(1), curve(0))))
  c.beginPath()
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = curve(t)
    const width = k * (0.92 + 0.47 * Math.sin(t * 19 + seed) + 0.18 * Math.sin(t * 45 + time * 2))
    const q = add(p, normal, -width)
    c.lineTo(q.x, q.y)
    edge.push(add(p, normal, width))
  }
  for (let j = n; j >= 0; j--) c.lineTo(edge[j].x, edge[j].y)
  c.fillStyle = '#fff'
  c.fill()
  const u = (time * 0.23 + seed * 0.44) % 1
  glint(c, curve(u), k * (7 + Math.sin(time * 4 + seed) * 3.6))
}
export function weave(c: C, hands: [Point[], Point[]], time: number, strength: number) {
  const [a, b] = hands[0][0]?.x < hands[1][0]?.x ? hands : [hands[1], hands[0]]
  if (!a.length || !b.length) return
  const gap = dist(a[9], b[9]),
    k = clamp(c.canvas.height / 700, 0.66, 2.6)
  const sag = clamp((c.canvas.height * 0.87 - gap * 0.38) * 0.22, 30 * k, 115 * k)
  const ids = [20, 16, 12, 8, 4]
  const fibers = ids.map((id, i) =>
    strand(a[id], b[id], sag * (0.06 + i * 0.56) + k * Math.sin(time * 2 + i) * 6, i * 37, time, k),
  )
  c.save()
  c.globalAlpha = strength
  c.lineCap = 'round'
  const rnd = random(123)
  for (let j = 1; j < fibers.length; j++) {
    let prev = 0
    for (let i = 1; i < 13; i++) {
      const t = (i + rnd() * 0.65) / 13,
        t2 = clamp(t + (rnd() - 0.5) * 0.08)
      const p = fibers[j - 1](t),
        q = fibers[j](t2)
      const m = mix(p, q)
      m.x += k * (rnd() - 0.5) * 16
      m.y += k * 8
      arc(c, p, q, m, '#0513245b', k * 2.1)
      arc(c, p, q, m, '#f4f6ffdf', k * 1.12)
      arc(c, p, q, add(m, pt(3 * k, k)), '#e5f4ff7d', k * 0.55)
      if (rnd() > 0.68)
        arc(c, fibers[j - 1](prev), q, add(mix(fibers[j - 1](prev), q), pt(0, 12 * k)), '#ffe2fc9e', k * 0.75)
      if (rnd() > 0.52) glint(c, q, k * (2.4 + 2.2 * Math.sin(i + time * 5)))
      prev = t
    }
  }
  fibers.forEach((f, i) => {
    c.beginPath()
    for (let j = 0; j <= 32; j++) {
      const p = f(j / 32)
      c.lineTo(p.x, p.y)
    }
    c.strokeStyle = '#0b1c286b'
    c.lineWidth = 4 * k
    c.stroke()
    bundle(c, f, k, i * 5, time)
  })
  c.restore()
}

export type Shot = {
  born: number
  origin: Point
  lastRoot?: Point
  side: number
  center: Point
  radius: number
  nodes: Point[][]
  seed: number
  travel: number
}
export function nozzle(hand: Point[]) {
  return mix(hand[0], hand[9], 0.21)
}
export function shoot(hand: Point[], side: number, w: number, h: number, t: number): Shot {
  const origin = nozzle(hand)
  const rnd = random(Math.floor(t * 17 + side * 83))
  const axis = unit(sub(hand[9], hand[0]))
  // Elevation is deliberately independent of the wrist roll. Even a horizontal
  // or inverted hand shoots UP. Tilt controls the lateral aim.
  const rise = Math.min(h * 0.63, Math.max(h * 0.24, origin.y - h * (0.149 + rnd() * 0.074)))
  const aim = clamp(axis.x * 0.66 + ((w * 0.5 - origin.x) / w) * 0.16 + (rnd() - 0.5) * 0.14, -0.62, 0.62)
  const center = pt(clamp(origin.x + aim * rise, w * 0.067, w * 0.933), origin.y - rise)
  const radius = Math.min(w * 0.25, h * 0.278, rise * 0.58) * (1 + rnd() * 0.16)
  const count = 16 + Math.floor(rnd() * 6),
    offset = tau * rnd()
  const nodes: Point[][] = []
  const slant = (rnd() - 0.5) * 0.47
  for (let i = 0; i < count; i++) {
    const angle = offset + ((i + rnd() * 0.45) * tau) / count
    const length = radius * (0.7 + rnd() * 0.56)
    const row = [pt(0, 0)]
    for (let j = 1; j <= 6; j++) {
      const a = angle + (rnd() - 0.5) * 0.094
      const distance = (length * (j - 0.37 + rnd() * 0.61)) / 6
      const x = distance * Math.cos(a)
      row.push(pt(x * 1.17, Math.sin(a) * distance * 0.71 + x * slant))
    }
    nodes.push(row)
  }
  return {
    born: t,
    origin,
    side,
    center,
    radius,
    nodes,
    seed: Math.floor(99999 * rnd()),
    travel: clamp((rise / h) * 218, 83, 142),
  }
}
export function jetTip(s: Shot, ms: number) {
  const u = clamp(ms / s.travel)
  const m = mix(s.origin, s.center, u * (1.18 - 0.18 * u))
  m.x += Math.sin(u * Math.PI) * s.radius * 0.045 * Math.sin(s.seed)
  return m
}
function thread(c: C, a: Point, b: Point, mid: Point, k: number, color: string) {
  arc(c, a, b, mid, '#0c213a70', k * 2.1)
  arc(c, a, b, mid, color, k)
}
function jet(c: C, root: Point, tip: Point, k: number, s: Shot, ms: number) {
  const u = clamp(ms / 380)
  const age = ms * 0.001
  const nor = perp(unit(sub(tip, root))),
    rand = random(s.seed + 56)
  const curve = (v: number, offset: number) => {
    const belly = Math.sin(v * Math.PI)
    const wave =
      (1 - u) * Math.sin(v * 13 - age * 42 + offset) * 3.1 + Math.sin(v * 8 + age * 8 + offset * 0.1) * 1.35
    const p = add(
      mix(root, tip, v),
      nor,
      belly * k * (wave + offset * (0.9 - 0.35 * u) + Math.sin(age * 6 + v * 11) * 0.84),
    )
    p.y += k * belly * (2 * u + Math.max(0, age - 0.64) ** 2 * 115)
    return p
  }
  c.lineJoin = 'round'
  for (let i = 0; i < 10; i++) {
    const offset = (rand() - 0.5) * (i < 6 ? 6 : 26)
    const size = (i === 0 ? 3.25 : i < 6 ? 1.12 : 0.53 + rand() * 0.52) * k
    c.beginPath()
    for (let j = 0; j <= 23; j++) {
      const p = curve(j / 23, offset)
      c.lineTo(p.x, p.y)
    }
    c.lineWidth = size + 1.15 * k
    c.strokeStyle = i === 0 ? '#061b32a8' : '#0c1d2a32'
    c.stroke()
    c.lineWidth = size
    c.strokeStyle = i === 0 ? '#a2b1c1' : i % 3 ? '#eff9ffed' : '#c7dceba6'
    c.stroke()
  }
  // Short splitting side filaments and highlight catches along the tension line.
  for (let i = 0; i < 17; i++) {
    const u = rand() * 0.85
    const a = curve(u, 0),
      b = curve(u + 0.03 + rand() * 0.112, 1)
    const m = add(mix(a, b), nor, (rand() - 0.5) * k * (6 + rand() * 18))
    arc(c, a, b, m, '#eaf8ffc6', (0.42 + rand() * 0.8) * k)
    if (i % 4 === 0) glint(c, a, (2 + rand() * 4) * k)
  }
}
export const SHOT_LIFETIME = 1420
export function drawShot(c: C, s: Shot, hand: Point[], now: number) {
  const ms = Math.max(9, now - s.born)
  const k = clamp(Math.min(c.canvas.width / 720, c.canvas.height / 680), 0.66, 2.25)
  if (hand.length) s.lastRoot = nozzle(hand)
  const root = s.lastRoot ?? s.origin
  const tip = jetTip(s, ms)
  const alpha = 1 - ease((ms - 920) / (SHOT_LIFETIME - 920))
  const rand = random(s.seed)
  c.save()
  c.lineCap = 'round'
  c.globalAlpha = alpha * (1 - ease((ms - 765) / 370))
  if (ms < 1140) jet(c, root, tip, k, s, ms)
  // Fine filaments leave the wrist at differing velocities and heights.
  if (ms < 490) {
    // Delayed off-axis jets trace an expanding cone before sticking to the fan.
    const fine = random(s.seed + 39)
    for (let i = 0; i < 10; i++) {
      const start = fine() * 70
      const elapsed = ms - start
      const u = clamp(elapsed / (s.travel + fine() * 88))
      const end = add(s.center, s.nodes[Math.floor(fine() * s.nodes.length)][5], 0.8)
      const a = mix(root, s.center, 0.38 * fine())
      const b = mix(a, end, u)
      if (elapsed < 0) continue
      const m = add(mix(a, b), pt((fine() - 0.5) * s.radius * 0.19, s.radius * 0.086 * u))
      c.globalAlpha = 0.84 * (1 - ease((ms - 190) / 300))
      thread(c, a, b, m, k * (0.55 + fine() * 0.89), '#ecf7ff')
      arc(c, a, b, add(m, pt(4 * k, -5 * k)), '#cbddeab8', 0.54 * k)
      glint(c, b, (1.6 + fine() * 3) * k)
    }
  }
  if (ms < 360) {
    const n = perp(unit(sub(s.center, s.origin)))
    for (let i = 0; i < 30; i++) {
      const u = clamp((ms / s.travel) * (0.53 + rand() * 0.58) - 0.26 * rand())
      const v = rand() * 0.22
      const slip = (rand() - 0.5) * s.radius * 0.49
      const a = add(mix(root, s.center, clamp(u - v)), n, slip * u * 0.58)
      const b = add(mix(root, s.center, u), n, slip * u)
      b.y += k * (ms * 0.001) ** 2 * 315
      c.globalAlpha = (0.42 + rand() * 0.56) * (1 - ease((ms - 135) / 225))
      arc(c, a, b, add(mix(a, b), n, slip * 0.19), silver[i % 4], k * (0.5 + rand() * 0.85))
      glint(c, b, (1 + rand() * 3) * k)
    }
    glint(c, tip, k * (17 - 13 * clamp(ms / 120)))
  }
  const open = clamp((ms - s.travel * 0.67) / 165)
  if (open > 0) {
    const size = 1 - (1 - open) ** 3 + Math.sin(open * Math.PI) * 0.075
    const age = Math.max(0, (ms - s.travel) * 0.001)
    const sag = clamp((ms - 790) / 650) ** 2 * k * 63
    const rng = random(s.seed + 6)
    const mesh = s.nodes.map((row, i) =>
      row.map((offset, j) => {
        const f = 1 + Math.sin(age * 27 - i * 0.56 + j * 0.55) * 0.057 * Math.exp(-age * 7)
        const lag = ((0.22 + 0.07 * Math.cos(i * 2.16)) * j) / 6
        const unfurl = 1 - (1 - clamp((open - lag) / (1 - lag))) ** 2
        const p = add(tip, offset, f * size * (0.19 + 0.81 * unfurl))
        p.y += j * k * 4 * (1 - unfurl)
        p.y += sag * (0.6 + j * 0.14) + Math.sin(2 * i + age * 8) * j * k * 0.21
        return p
      }),
    )
    c.globalAlpha = alpha
    for (let i = 0; i < mesh.length; i++) {
      const row = mesh[i],
        next = mesh[(i + 1) % mesh.length]
      const attach = row[6]
      if (i % 3 === 0) {
        // Trailing branches join the supporting rope at different heights.
        const a = mix(tip, root, 0.17 + rng() * 0.31)
        c.globalAlpha = alpha * 0.74 * (1 - ease((ms - 690) / 340))
        const m = mix(mix(attach, a), tip, 0.1 + rng() * 0.32)
        arc(c, a, attach, m, '#e4f6ff', k * (0.52 + rng() * 0.48))
      }
      for (let j = 1; j <= 6; j++) {
        const a = row[j - 1],
          b = row[j],
          d = next[j]
        c.globalAlpha = alpha * (1 - 0.089 * j + 0.14 * rng()) * (1 - ease((ms - 1000 - rng() * 230) / 260))
        const mid = add(mix(a, b), pt((rng() - 0.5) * k * 5, (2 + rng() * 7) * k))
        thread(c, a, b, mid, (0.8 + rng() * 0.97) * k, silver[i % 4])
        if (rng() > 0.43) arc(c, a, b, add(mid, pt(-k * 3, 2 * k)), '#ffffffb4', k * 0.68)
        const sag = mix(mix(b, d), tip, 0.065 + 0.09 * rng())
        if (rng() > 0.17 || j < 3) thread(c, b, d, sag, (0.48 + rng() * 0.84) * k, '#f0f9ff')
        if (rng() > 0.72) glint(c, b, (2 + rng() * 3) * k)
        if (j === 6 && i % 2 === 0) {
          const reach = mix(tip, b, 1 + rng() * 0.77)
          arc(c, b, reach, add(mix(b, reach), pt(0, k * 6)), '#e9efffde', k * 0.92)
        }
      }
    }
  }
  c.restore()
}
