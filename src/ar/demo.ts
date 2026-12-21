import { add, dist, emptyRig, pt, ease, type Point, type Rig } from './geometry.ts'
import type { Action } from './motion.ts'

function demoHand(wrist: Point, size: number, dir: number, rot: number, sign: string, phase: number) {
  const p = [wrist]
  function joint(x: number, y: number, z = 0) {
    const v = add(
      wrist,
      pt(dir * x * Math.cos(rot) - y * Math.sin(rot), dir * x * Math.sin(rot) + y * Math.cos(rot)),
      size,
    )
    v.z = z * size
    p.push(v)
  }
  if (sign === 'reset') {
    joint(0.32, -0.13)
    joint(0.62, -0.44)
    joint(0.32, -0.66, -0.35)
    joint(-0.11, -0.65, -0.6)
  } else {
    joint(0.32, -0.13)
    joint(0.58, -0.33)
    joint(0.85, -0.46)
    joint(1.08, -0.62 + Math.sin(phase) * 0.08)
  }
  for (let j = 0; j < 4; j++) {
    const x = 0.45 - j * 0.296,
      y = [-0.98, -1.02, -0.96, -0.81][j]
    const len = [0.96, 1.06, 0.97, 0.72][j]
    const bend = sign === 'reset' || ((sign === 'suit' || sign === 'fire') && (j === 1 || j === 2))
    const drift = (1.35 - j) * 0.23 + Math.sin(phase + j) * 0.092
    joint(x, y)
    if (bend) {
      joint(x * 1.06, y - 0.21, -0.23)
      joint(x, y + 0.06, -0.42)
      joint(x * 0.86, y + 0.39, -0.47)
    } else {
      joint(x + drift * 0.44, y - len * 0.47)
      joint(x + drift * 0.8, y - len * 0.77)
      joint(x + drift, y - len)
    }
  }
  return p
}

export function demoPose(w: number, h: number, t: number, action: Action, age = 600): Rig {
  const r = emptyRig(),
    p = r.pose
  const s = Math.min(w * 0.4, h * 0.535)
  const center = pt(w * 0.5, h * 0.542 + s * 0.018 * Math.sin(t * 2))
  const head = add(center, pt(Math.sin(t * 1.5) * 0.023, -0.417), s)
  const fw = s * 0.33,
    fh = fw * 1.29
  r.face = [
    pt(-0.5, 0),
    pt(0.5, 0),
    pt(0, -0.5),
    pt(0, 0.5),
    pt(Math.sin(t * 1.5) * 0.084, 0.048),
    pt(-0.27, -0.06),
    pt(0.27, -0.08),
  ].map((v) => add(head, pt(v.x * fw, v.y * fh)))
  r.hands.forEach((_, i) => {
    const sign = i === 0 ? -1 : 1
    const opened = action === 'weave'
    const show = i === 0 || opened
    const casting = action === 'fire'
    const snap = casting ? ease((age - 62) / 127) - ease((age - 192) / 196) * 0.48 : 0
    const dx = !show
      ? 0.628
      : opened
        ? 0.83 + 0.094 * Math.cos(t * 2)
        : (casting ? 0.862 + snap * 0.099 : 0.735) + 0.04 * Math.sin(t * 3)
    const wrist = add(
      center,
      pt(
        dx * sign,
        show
          ? (opened ? 0.015 : casting ? 0.46 - snap * 0.148 : 0.11) + Math.sin(t * 3 + i * 2) * 0.06
          : 1.48,
      ),
      s,
    )
    p[11 + i] = add(center, pt(0.5 * sign, sign * Math.sin(t) * 0.019), s)
    p[13 + i] = add(
      center,
      pt(
        (show ? (casting ? 0.724 : 0.78) : 0.67) * sign,
        (show ? (casting ? 0.714 : 0.57) : 0.75) + Math.cos(t * 2) * 0.029,
      ),
      s,
    )
    p[15 + i] = wrist
    p[23 + i] = add(center, pt(0.36 * sign, 1.4), s)
    r.hands[i] = show
      ? demoHand(
          wrist,
          s * (opened ? 0.164 : 0.194),
          -sign,
          (opened ? -sign * 0.19 : casting ? sign * (0.38 - snap * 0.16) : sign * 0.23) +
            0.12 * Math.sin(t * 2 + i),
          show ? action : 'open',
          t * 2 + i,
        )
      : []
  })
  return r
}

export function rigCenter(r: Rig, w: number, h: number) {
  if (r.face.length && dist(r.face[0], r.face[1]) > 5) return r.face[4]
  return r.pose[0] ?? pt(w * 0.5, h * 0.43)
}
