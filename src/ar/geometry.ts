export type Point = { x: number; y: number; z?: number; visibility?: number }
export type Hand = { points: Point[]; world?: Point[] }
export type Result = { hands: Hand[]; bodyOnly?: boolean; pose?: Point[]; face?: Point[] }
export type Rig = { pose: Point[]; face: Point[]; hands: [Point[], Point[]] }

export const pt = (x: number, y: number): Point => ({ x, y })
export const add = (a: Point, b: Point, k = 1) => pt(a.x + b.x * k, a.y + b.y * k)
export const sub = (a: Point, b: Point) => pt(a.x - b.x, a.y - b.y)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const mix = (a: Point, b: Point, t = 0.5) => pt(lerp(a.x, b.x, t), lerp(a.y, b.y, t))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const unit = (v: Point) => {
  const m = Math.hypot(v.x, v.y) || 1
  return pt(v.x / m, v.y / m)
}
export const perp = (v: Point) => pt(-v.y, v.x)
export const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
export const ease = (t: number) => {
  const k = clamp(t)
  return k * k * (3 - 2 * k)
}
export const valid = (v?: Point, threshold = 0.38): v is Point =>
  !!v && Number.isFinite(v.x + v.y) && (v.visibility ?? 1) >= threshold
export const emptyRig = (): Rig => ({ pose: [], face: [], hands: [[], []] })
export function cover(w: number, h: number, sourceW: number, sourceH: number, mirror: boolean) {
  const scale = Math.max(w / sourceW, h / sourceH)
  const width = sourceW * scale,
    height = sourceH * scale,
    x = (w - width) / 2,
    y = (h - height) / 2
  return {
    x,
    y,
    width,
    height,
    project: (p: Point): Point => ({
      x: x + (mirror ? 1 - p.x : p.x) * width,
      y: y + p.y * height,
      z: (p.z ?? 0) * width,
      visibility: p.visibility,
    }),
  }
}
