import { add, clamp, dist, mix, pt, sub, unit, perp, valid, type Point, type Rig } from './geometry.ts'
import { fallbackPose } from './motion.ts'
import { surface, ramp, ready, textile, layer, type Texture } from './materials.ts'

type C = CanvasRenderingContext2D
const red = ['#210710', '#740c19', '#c8202e', '#9d101f', '#590816', '#210613']
const graphite = ['#070a12', '#182334', '#37465a', '#1d2738', '#111825', '#050708']
const neutral = new WeakMap<Texture, Texture>()
function panel(
  c: C,
  name: Parameters<typeof surface>[0],
  x: number,
  y: number,
  w: number,
  h: number,
  plain: boolean,
  yaw = 0,
  pitch = 0,
) {
  if (!ready()) {
    c.fillStyle = ramp(c, x, 0, x + w, 0, ...(plain ? graphite : red))
    c.beginPath()
    c.roundRect(x, y, w, h, Math.min(h, w) * 0.39)
    c.fill()
    return
  }
  const src = surface(name, yaw, pitch)
  if (!plain) {
    c.drawImage(src, x, y, w, h)
    return
  }
  let tex = neutral.get(src)
  if (!tex) {
    const ctx = layer(src.width, src.height)
    ctx.filter = 'grayscale(1) brightness(.68)'
    ctx.drawImage(src, 0, 0)
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = '#14253964'
    ctx.fillRect(0, 0, src.width, src.height)
    tex = ctx.canvas
    neutral.set(src, tex)
  }
  c.drawImage(tex, x, y, w, h)
}
function line(c: C, a: Point, b: Point, width: number, color: string | CanvasGradient) {
  c.beginPath()
  c.moveTo(a.x, a.y)
  c.lineTo(b.x, b.y)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
function contact(c: C, at: Point, rx: number, ry: number, strength = 0.72) {
  c.save()
  c.translate(at.x, at.y)
  c.scale(rx, ry)
  const g = c.createRadialGradient(0, 0, 0.06, 0, 0, 1)
  g.addColorStop(0, 'rgba(2,4,11,' + strength + ')')
  g.addColorStop(1, '#02041000')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
// A local frame for each upper arm, forearm and finger. The camera projection
// fixes the distance between the two joints even as a segment foreshortens.
function along(c: C, a: Point, b: Point) {
  c.translate(a.x, a.y)
  c.rotate(Math.atan2(a.x - b.x, b.y - a.y))
  return dist(a, b)
}
function arm(c: C, a: Point, b: Point, r: number, upper: boolean, plain: boolean, side: number) {
  const length = dist(a, b)
  if (length < 2) return
  c.save()
  along(c, a, b)
  c.scale(side, 1)
  const cap = upper ? r * 1.07 : r * 0.932
  const end = upper ? r * 0.47 : r * 0.072
  const width = r * (upper ? 2.06 : 1.99)
  const fill = graphite
  const g = ramp(c, -r, 0, r, 0, ...fill)
  c.fillStyle = g
  c.beginPath()
  c.ellipse(0, upper ? length : 0, r * (upper ? 0.78 : 0.812), r * (upper ? 0.77 : 0.814), 0, 0, Math.PI * 2)
  c.fill()
  if (!upper) {
    c.beginPath()
    c.ellipse(0, 0, r * 0.839, r * 0.78, 0, 0, Math.PI * 2)
    c.clip()
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = i % 2 ? '#00060e66' : '#dec5bc44'
      c.lineWidth = r * 0.031
      c.beginPath()
      c.moveTo(-r, r * (i * 0.1 - 0.28))
      c.quadraticCurveTo(-r * 0.38, r * 0.14, r, r * (i * 0.08 - 0.32))
      c.stroke()
    }
    c.restore()
    c.save()
    along(c, a, b)
    c.scale(side, 1)
  }
  panel(c, upper ? 'bicep' : 'forearm', -width / 2, -cap, width, length + cap + end, plain)
  if (!upper) {
    c.fillStyle = ramp(c, -r * 0.74, 0, r * 0.74, 0, '#090b10', '#535e62', '#11151b', '#252b32', '#090b10')
    c.beginPath()
    c.roundRect(-r * 0.717, length - r * 0.171, r * 1.434, r * 0.285, r * 0.078)
    c.fill()
    c.fillStyle = ramp(c, -r * 0.75, 0, r * 0.75, 0, '#101014', '#e8e7e5', '#575e65', '#87929a', '#111820')
    c.fillRect(-r * 0.707, length - r * 0.115, r * 1.414, r * 0.051)
  }
  c.restore()
}
function chest(c: C, shoulder: Point, hip: Point, w: number, angle: number, plain: boolean, yaw: number) {
  c.save()
  c.translate(shoulder.x, shoulder.y)
  c.rotate(angle)
  const delta = sub(hip, shoulder)
  const dx = (delta.x * Math.cos(angle) + delta.y * Math.sin(angle)) / w
  const dy = (-delta.x * Math.sin(angle) + delta.y * Math.cos(angle)) / w
  const chestH = w * (clamp(dy, 1.16, 1.58) + 0.4)
  c.transform(1, 0, clamp(dx / Math.max(0.9, dy), -0.5, 0.5), 1, 0, 0)
  panel(c, 'torso', -w * 0.566, -w * 0.355, w * 1.132, chestH * 1.036, plain, yaw)
  c.restore()
}
function head(
  c: C,
  center: Point,
  w: number,
  h: number,
  roll: number,
  yaw: number,
  pitch: number,
  plain: boolean,
) {
  c.save()
  c.translate(center.x, center.y)
  c.rotate(roll)
  contact(c, pt(0, h * 0.419), w * 0.367, h * 0.144, 0.73)
  panel(c, 'head', -w * 0.5, -h * 0.5, w, h, plain, yaw, pitch)
  c.restore()
}
function neck(c: C, chin: Point, shoulder: Point, r: number, plain: boolean) {
  const from = mix(chin, shoulder, -0.62),
    to = add(shoulder, pt(0, -r * 0.38))
  c.save()
  const len = along(c, from, to)
  const g = ramp(c, -r, 0, r, 0, ...(plain ? graphite : red))
  c.fillStyle = g
  c.beginPath()
  c.moveTo(-r, -r)
  c.lineTo(r, -r)
  c.quadraticCurveTo(r * 0.8, len * 0.59, 1.32 * r, len)
  c.lineTo(-1.32 * r, len)
  c.quadraticCurveTo(-0.8 * r, len * 0.49, -r, -r)
  c.closePath()
  c.fill()
  c.clip()
  if (textile) {
    c.globalAlpha = plain ? 0 : 0.32
    c.drawImage(textile, -r, -r, r * 2, len + 2 * r)
    c.globalAlpha = 1
  }
  c.fillStyle = ramp(c, 0, 0, 0, len, '#050714dc', '#08040d76', '#05081100')
  c.fillRect(-r * 1.4, -r, r * 2.8, len + r)
  c.restore()
}

function segment(c: C, a: Point, b: Point, r: number, tip: boolean, plain: boolean) {
  const n = perp(unit(sub(b, a)))
  const aa = add(mix(a, b), n, -r),
    bb = add(mix(a, b), n, r)
  const g = ramp(c, aa.x, aa.y, bb.x, bb.y, ...(plain ? graphite : red))
  const end = tip ? add(b, unit(sub(b, a)), r * 0.42) : b
  line(c, a, end, 2.078 * r, '#34111b94')
  line(c, a, end, r * 2, g)
  c.save()
  const len = along(c, a, end)
  c.beginPath()
  c.roundRect(-r, -r, 2 * r, len + 2 * r, r)
  c.clip()
  if (textile && !plain) {
    c.globalAlpha = 0.4
    c.drawImage(textile, -r, -r, r * 2, len + r * 2)
    c.globalAlpha = 1
  }
  for (let i = 0; i < 2; i++) {
    c.strokeStyle = i === 0 ? '#27051668' : '#d594883e'
    c.lineWidth = Math.max(0.32, r * 0.097)
    c.beginPath()
    c.moveTo(-r, r * (i * 0.14 + 0.07))
    c.quadraticCurveTo(-r * 0.15, r * (i * 0.13 + 0.54), r, r * (i * 0.14 + 0.01))
    c.stroke()
  }
  if (tip) {
    c.fillStyle = ramp(c, -r, 0, r, 0, '#060811c4', '#06081130', '#1f080c50', '#070a12a9')
    c.beginPath()
    c.ellipse(0, len, r * 0.79, r * 0.766, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}
export function glove(c: C, p: Point[], plain = false) {
  if (p.length !== 21) return
  const w = clamp((dist(p[5], p[17]) + dist(p[0], p[9]) * 0.8) * 0.58, 7, c.canvas.height * 0.32)
  const n = unit(sub(p[5], p[17])),
    v = unit(sub(p[9], p[0]))
  const a = add(p[0], n, w * 0.448),
    b = add(p[0], n, -w * 0.45),
    base = add(p[0], v, -w * 0.095)
  const r = add(mix(p[2], p[5], 0.6), n, w * 0.05),
    l = add(mix(b, p[17], 0.49), n, -w * 0.073)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const color = ramp(c, b.x, b.y, a.x, a.y, ...(plain ? graphite : red))
  const points = [base, a, p[1], p[2], r, p[5], p[9], p[13], p[17], l, b]
  c.beginPath()
  for (let i = 0; i < points.length; i++) {
    const cur = points[i],
      next = points[(i + 1) % points.length],
      m = mix(cur, next)
    if (i === 0) c.moveTo(cur.x, cur.y)
    c.quadraticCurveTo(cur.x, cur.y, m.x, m.y)
  }
  c.closePath()
  c.lineWidth = w * 0.207
  c.strokeStyle = color
  c.stroke()
  c.fillStyle = color
  c.fill()
  c.save()
  c.clip()
  const m = mix(p[0], p[9], 0.56)
  if (textile && !plain) {
    c.globalAlpha = 0.48
    c.drawImage(textile, m.x - w, m.y - w, 2 * w, 2 * w)
    c.globalAlpha = 1
  }
  for (let j = 0; j < 3; j++) {
    const q = add(m, v, w * (j * 0.215 - 0.2))
    c.beginPath()
    const x = add(q, n, -w * 0.73),
      y = add(q, n, w * 0.59),
      z = add(q, v, -0.234 * w)
    c.moveTo(x.x, x.y)
    c.quadraticCurveTo(z.x, z.y, y.x, y.y)
    c.strokeStyle = '#15081799'
    c.lineWidth = w * 0.016
    c.stroke()
    c.strokeStyle = '#ecdfc777'
    c.lineWidth = w * 0.006
    c.stroke()
  }
  contact(c, mix(p[5], p[17]), w * 0.86, w * 0.29, 0.54)
  c.restore()
  const order = [1, 5, 9, 13, 17].sort((i, j) => (p[j + 3].z ?? 0) - (p[i + 3].z ?? 0))
  for (const i of order) {
    for (let j = 0; j < 3; j++) {
      const size = w * (i === 1 ? 0.161 : i === 17 ? 0.117 : 0.138) * (1 - j * 0.099)
      segment(c, p[i + j], p[i + j + 1], size, j === 2, plain)
    }
  }
  // A recessed brushed-metal nozzle laid into the heel of the palm.
  c.save()
  const loc = mix(p[0], p[9], 0.21)
  c.translate(loc.x, loc.y)
  c.rotate(Math.atan2(v.x, -v.y))
  c.scale(w, w)
  for (const [index, shade] of [
    '#080913',
    ramp(c, -0.161, -0.08, 0.138, 0.19, '#292c33', '#b8c2c8', '#373a40', '#abadb4'),
    '#080c12',
    '#405465',
    '#010912',
  ].entries()) {
    const radius = [0.169, 0.147, 0.107, 0.073, 0.048][index]
    c.beginPath()
    c.ellipse(0, 0, radius, radius * 0.84, 0, 0, Math.PI * 2)
    c.fillStyle = shade
    c.fill()
  }
  c.restore()
  c.restore()
}

export function drawSuit(c: C, source: Rig, plain = false) {
  const { pose: p, face: f, hands } = fallbackPose(source)
  c.save()
  c.lineJoin = 'round'
  const body = valid(p[11]) && valid(p[12])
  const width = body
    ? clamp(Math.max(dist(p[11], p[12]), f.length ? dist(f[2], f[3]) * 1.39 : 0), 26, c.canvas.width * 1.8)
    : 0
  const shoulder = body ? mix(p[11], p[12]) : pt(0, 0)
  const l = body && p[11].x < p[12].x ? 11 : 12,
    r = l === 11 ? 12 : 11
  const roll = body ? Math.atan2(p[r].y - p[l].y, p[r].x - p[l].x) : 0
  const hip =
    valid(p[23], 0.24) && valid(p[24], 0.24) ? mix(p[23], p[24]) : add(shoulder, pt(0, 1), width * 1.37)
  const lower: Array<[Point, Point, number, number]> = []
  if (body) {
    for (const i of [0, 1]) {
      const a = p[11 + i],
        h = hands[i],
        dir = 11 + i === l ? -1 : 1
      const wrist = h[0] ?? (valid(p[15 + i]) ? p[15 + i] : undefined)
      const elbow = valid(p[13 + i], 0.28)
        ? p[13 + i]
        : wrist
          ? add(mix(a, wrist), pt(dir * 0.27, 0.3), width)
          : add(a, pt(dir * 0.13, 0.85), width)
      const span = h.length ? dist(h[0], h[9]) : 0
      if (wrist) lower.push([elbow, wrist, clamp(span * 0.631, width * 0.148, width * 0.198), dir])
      arm(c, a, elbow, width * 0.2, true, plain, dir)
    }
    if (f.length) neck(c, f[3], shoulder, width * 0.168, plain)
    const twist = clamp((((p[l].z ?? 0) - (p[r].z ?? 0)) / width) * 0.24, -0.38, 0.38)
    chest(c, shoulder, hip, width, roll, plain, Math.round(twist * 8) / 8)
  }
  if (f.length) {
    const [a, b, top, chin, nose, e1, e2] = f
    const angle = Math.atan2(Math.sign(e2.x - e1.x) * (e2.y - e1.y), Math.abs(e2.x - e1.x))
    const center = mix(top, chin, 0.355)
    const h = dist(top, chin) * 1.489,
      w = clamp(dist(a, b) * 1.415, h * 0.741, h * 0.825)
    const ref = mix(top, chin, 0.5)
    const yaw = clamp(
      (((nose.x - ref.x) * Math.cos(angle) + (nose.y - ref.y) * Math.sin(angle)) / w) * 2.8,
      -0.89,
      0.89,
    )
    const pitch = clamp((dist(top, nose) / h - 0.42) * 2.85, -0.36, 0.36)
    if (h > 8) head(c, center, w, h, angle, yaw, pitch, plain)
  } else if (body && valid(p[0])) {
    const ears = valid(p[7]) && valid(p[8]) ? dist(p[7], p[8]) : 0
    const w = clamp(ears * 1.34, width * 0.43, width * 0.69)
    head(c, add(p[0], pt(0, -0.13), w), w, w * 1.29, roll, 0, 0, plain)
  }
  for (const [elbow, wrist, radius, side] of lower) {
    if (wrist.x > 0 && wrist.x < c.canvas.width)
      contact(c, mix(elbow, wrist), radius * 1.14, dist(elbow, wrist) * 0.58, 0.35)
    arm(c, elbow, wrist, radius, false, plain, side)
  }
  for (const h of hands) glove(c, h, plain)
  c.restore()
}
