import { clamp, lerp } from './geometry.ts'
import { asset } from './assets.ts'

type C = CanvasRenderingContext2D
export type Texture = HTMLCanvasElement
const image = new Image()
image.src = asset('art/suit.webp')
export const city = new Image()
city.src = asset('art/skyline.webp')

export function layer(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.round(w)
  c.height = Math.round(h)
  return c.getContext('2d')!
}

type Panel = 'torso' | 'head' | 'bicep' | 'forearm'
type Profile = [number, number][]
const panels: Record<Panel, [number, number, number, number, number, number, Profile]> = {
  // Source bands on the material sheet followed by destination width, height
  // and the normalized radius of the solid at each cross-section.
  torso: [
    104,
    773,
    20,
    1008,
    718,
    1024,
    [
      [0, 0.299],
      [0.035, 0.32],
      [0.065, 0.46],
      [0.11, 0.77],
      [0.144, 0.986],
      [0.23, 1],
      [0.355, 0.988],
      [0.447, 0.942],
      [0.56, 0.85],
      [0.67, 0.79],
      [0.83, 0.805],
      [1, 0.9],
    ],
  ],
  head: [
    862,
    1180,
    12,
    443,
    330,
    462,
    [
      [0, 0],
      [0.015, 0.298],
      [0.044, 0.49],
      [0.091, 0.68],
      [0.158, 0.812],
      [0.25, 0.936],
      [0.35, 0.99],
      [0.47, 1],
      [0.57, 0.982],
      [0.68, 0.92],
      [0.773, 0.815],
      [0.85, 0.729],
      [0.911, 0.589],
      [0.972, 0.336],
      [1, 0],
    ],
  ],
  bicep: [
    877,
    1119,
    471,
    981,
    254,
    532,
    [
      [0, 0],
      [0.018, 0.41],
      [0.066, 0.721],
      [0.123, 0.875],
      [0.207, 0.99],
      [0.275, 1],
      [0.34, 0.978],
      [0.43, 0.932],
      [0.52, 0.96],
      [0.61, 0.943],
      [0.73, 0.845],
      [0.83, 0.74],
      [0.947, 0.683],
      [1, 0.67],
    ],
  ],
  forearm: [
    1248,
    1459,
    247,
    939,
    240,
    614,
    [
      [0, 0.081],
      [0.017, 0.48],
      [0.062, 0.851],
      [0.11, 0.965],
      [0.16, 1],
      [0.295, 0.986],
      [0.4, 0.95],
      [0.57, 0.84],
      [0.76, 0.706],
      [0.91, 0.674],
      [0.937, 0.701],
      [1, 0.69],
    ],
  ],
}
function silhouette(p: Profile, f: number) {
  const i = Math.max(
    1,
    p.findIndex((s) => s[0] >= f),
  )
  const [a, start] = p[i - 1],
    [b, end] = p[i]
  const value = (f - a) / (b - a)
  // Cubic Hermite interpolation avoids corners in the contour.
  const before = p[Math.max(0, i - 2)],
    after = p[Math.min(i + 1, p.length - 1)]
  const m0 = ((end - before[1]) / (b - before[0])) * (b - a),
    m1 = ((after[1] - start) / (after[0] - a)) * (b - a)
  const v = value
  return start + (end - start) * v * v * (3 - 2 * v) + m0 * v * (1 - v) * (1 - v) - m1 * v * v * (1 - v)
}
type Section = { x0: number; x1: number; row: number }
let atlas: Uint8ClampedArray
const bands = new Map<Panel, Section[]>()
const surfaces = new Map<string, Texture>()
export let textile: Texture | undefined
export function ready() {
  return !!atlas
}

// Build the texture coordinates once. Background and silhouette pixels are
// excluded from the UV bounds, including at the rolled edge of the collar.
function load() {
  const c = layer(1536, 1024)
  c.drawImage(image, 0, 0)
  atlas = c.getImageData(0, 0, 1536, 1024).data
  for (const name of Object.keys(panels) as Panel[]) {
    const [left, right, top, bottom] = panels[name],
      rows: Section[] = []
    for (let y = top; y <= bottom; y++) {
      let l = left,
        r = right
      const blank = (x: number) => atlas[(y * 1536 + x) * 4 + 1] > 144
      while (l < right && blank(l)) l++
      while (r > left && blank(r)) r--
      if (l + 10 >= r) {
        l = (left + right) / 2 - 6
        r = l + 12
      }
      rows.push({ x0: l + 2, x1: r - 2, row: y })
    }
    bands.set(name, rows)
  }
  const tile = layer(128, 128)
  tile.drawImage(image, 944, 508, 94, 94, 0, 0, 128, 128)
  textile = tile.canvas
  for (const name of ['bicep', 'forearm', 'head', 'torso'] as const) surface(name)
}
export const materialReady = image
  .decode()
  .then(load)
  .catch(() => {})
export const cityReady = city.decode().catch(() => {})

// Orthographic ray intersection with a stack of elliptical sections. Rotate
// surface normals and UVs about the longitudinal axis, then apply local rim
// lighting and view-dependent visor reflections. Cache quantized views so the
// AR loop normally composites already lit surfaces with Canvas 2D.
export function surface(name: Panel, angle = 0, tilt = 0) {
  const yaw = Math.round(angle * 18) / 18,
    pitch = Math.round(tilt * 13) / 13
  const key = name + ':' + yaw + ':' + pitch
  const cached = surfaces.get(key)
  if (cached) {
    surfaces.delete(key)
    surfaces.set(key, cached)
    return cached
  }
  const rows = bands.get(name)!
  const [, , , , w, h, profile] = panels[name]
  const c = layer(w, h),
    data = c.createImageData(w, h),
    out = data.data
  const sn = Math.sin(yaw),
    cs = Math.cos(yaw)
  const head = name === 'head'
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h
    const radius = clamp(silhouette(profile, v))
    const rx = w * 0.5 * radius
    const dy =
      ((silhouette(profile, clamp(v + 0.003)) - silhouette(profile, clamp(v - 0.003))) * w) / (0.012 * h)
    const norm = 1 / Math.sqrt(1 + dy * dy)
    const start = Math.max(0, Math.floor(w * 0.5 - rx)),
      end = Math.min(w, Math.ceil(w * 0.5 + rx))
    for (let x = start; x < end; x++) {
      const nx = clamp((x + 0.5 - w * 0.5) / rx, -1, 1)
      const nz = Math.sqrt(1 - nx * nx)
      const localX = nx * cs - nz * sn
      const localZ = nz * cs + nx * sn
      const t = clamp(v - pitch * nz * radius * 0.29)
      const row = rows[Math.round(t * (rows.length - 1))]
      // The reflected skyline on the lens slides relative to the fabric.
      const lens = head && t > 0.365 && t < 0.618 && localZ > 0.15
      const u = localZ < 0 ? localX * 0.99 : clamp(localX + (lens ? sn * 0.018 * nz : 0), -1, 1)
      const sx = lerp(row.x0, row.x1, 0.5 + u * 0.5)
      const index = (row.row * 1536 + Math.floor(sx)) * 4
      const frac = sx % 1
      const o = (y * w + x) * 4
      const rim = (1 - nz * norm) ** 3
      const spec = lens ? Math.max(0, nz * 0.85 - nx * 0.52) ** 38 * 32 : 0
      const shade = (0.83 + 0.27 * nz + 0.05 * dy * norm - 0.06 * nx) * (localZ < 0 ? 0.76 : 1)
      const highlight = spec + rim * (nx > 0 ? 84 : 47)
      out[o] = lerp(atlas[index], atlas[index + 4], frac) * shade + highlight * (nx > 0 ? 1 : 0.61)
      out[o + 1] = lerp(atlas[index + 1], atlas[index + 5], frac) * shade + highlight * 0.77
      out[o + 2] = lerp(atlas[index + 2], atlas[index + 6], frac) * shade + highlight * (nx > 0 ? 0.54 : 1.19)
      out[o + 3] = Math.round(clamp(rx + 0.5 - Math.abs(x + 0.5 - w * 0.5)) * 255)
    }
  }
  c.putImageData(data, 0, 0)
  if (surfaces.size >= 28) surfaces.delete(surfaces.keys().next().value!)
  surfaces.set(key, c.canvas)
  return c.canvas
}

export function ramp(c: C, x: number, y: number, ex: number, ey: number, ...stops: string[]) {
  const fill = c.createLinearGradient(x, y, ex, ey)
  stops.forEach((s, i) => fill.addColorStop(i / (stops.length - 1), s))
  return fill
}
