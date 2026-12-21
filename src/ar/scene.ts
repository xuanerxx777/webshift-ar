import { city, materialReady, cityReady, layer } from './materials'
import { pt, emptyRig } from './geometry'
import { drawSuit } from './suit'
import { random } from './silk'
type C = CanvasRenderingContext2D

function skyline(c: C, w: number, h: number, soft: boolean) {
  c.fillStyle = '#0d1924'
  c.fillRect(0, 0, w, h)
  if (!city.naturalWidth) return
  const scale = Math.max(w / city.naturalWidth, h / city.naturalHeight) * (soft ? 1.15 : 1)
  const cw = city.naturalWidth * scale,
    ch = city.naturalHeight * scale
  c.save()
  if (soft) c.filter = 'blur(' + Math.max(3, h * 0.008) + 'px) brightness(.54)'
  c.drawImage(city, (w - cw) * 0.71, (h - ch) * 0.55, cw, ch)
  c.restore()
}
export function demoBackdrop(c: C, w: number, h: number) {
  skyline(c, w, h, true)
  const g = c.createRadialGradient(0.44 * w, 0.31 * h, 0, 0.5 * w, 0.4 * h, Math.max(w, h) * 0.61)
  g.addColorStop(0, '#6292b33a')
  g.addColorStop(1, '#02060ecc')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}

export function observeCover(canvas: HTMLCanvasElement) {
  let stopped = false
  const paint = () => {
    if (stopped) return
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height) return
    const ratio = Math.min(2.4, 2140 / width)
    const w = (canvas.width = Math.round(width * ratio)),
      h = (canvas.height = Math.round(height * ratio))
    const c = canvas.getContext('2d')
    if (!c) return
    const phone = w / h < 1.26,
      portrait = w / h < 1.9
    skyline(c, w, h, false)
    const stage = layer(w, h)
    const cx = w * (phone ? 0.742 : portrait ? 0.743 : 0.704)
    const cy = h * (phone ? 0.509 : 0.711),
      s = h * (phone ? 0.672 : 0.959)
    const rig = emptyRig(),
      pose = rig.pose
    const point = (x: number, y: number) => pt(cx + x * s, cy + y * s)
    pose[11] = { ...point(-0.5, 0.058), z: -0.49 * s }
    pose[12] = { ...point(0.46, -0.095), z: 0.47 * s }
    pose[13] = point(-0.87, 0.51)
    pose[14] = point(1.03, -0.02)
    pose[15] = point(-1.05, 0.85)
    pose[16] = point(1.78, -0.22)
    pose[23] = point(-0.023, 1.36)
    pose[24] = point(0.68, 1.19)
    const head = point(-0.123, -0.303)
    const angle = -0.132
    const face = (x: number, y: number) =>
      pt(
        head.x + (x * Math.cos(angle) - y * Math.sin(angle)) * s,
        head.y + (x * Math.sin(angle) + y * Math.cos(angle)) * s,
      )
    rig.face = [
      face(-0.172, 0),
      face(0.172, 0),
      face(0, -0.199),
      face(0, 0.207),
      face(-0.076, 0.074),
      face(-0.11, -0.014),
      face(0.09, -0.014),
    ]
    drawSuit(stage, rig)
    const rim = stage.createLinearGradient(cx - 0.59 * s, 0, cx + 0.61 * s, 0)
    rim.addColorStop(0, '#071832a6')
    rim.addColorStop(0.48, '#00071618')
    rim.addColorStop(0.78, '#ed67311a')
    rim.addColorStop(1, '#ffbe714f')
    stage.globalCompositeOperation = 'source-atop'
    stage.fillStyle = rim
    stage.fillRect(0, 0, w, h)
    c.save()
    c.shadowBlur = h * 0.053
    c.shadowColor = '#020411ac'
    c.shadowOffsetX = -0.021 * s
    c.shadowOffsetY = 0.014 * s
    c.drawImage(stage.canvas, 0, 0)
    c.restore()
    const light = c.createRadialGradient(
      cx + 0.37 * s,
      cy - 0.25 * s,
      0,
      cx + 0.37 * s,
      cy - 0.25 * s,
      s * 0.377,
    )
    light.addColorStop(0, '#ffc38d5a')
    light.addColorStop(0.23, '#e9903932')
    light.addColorStop(1, '#c4742300')
    c.globalCompositeOperation = 'screen'
    c.fillStyle = light
    c.fillRect(0, 0, w, h)
    const rnd = random(352)
    for (let i = 0; i < 680; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        rad = rnd() ** 4
      c.lineWidth = 0.2 + rad * 0.002 * h
      c.strokeStyle = 'rgba(223,241,255,' + (0.025 + 0.35 * rnd() ** 3) + ')'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x - rad * h * 0.013, y + rad * h * 0.021)
      c.stroke()
    }

    // Strands illuminated in the near foreground leave the focal plane.
    for (let j = 0; j < 4; j++) {
      const x = cx + (0.038 + j * 0.072) * s
      for (let i = 0; i < 8; i++) {
        c.beginPath()
        c.moveTo(x + (rnd() - 0.5) * 0.05 * s, h * 1.07)
        c.quadraticCurveTo(
          cx + (0.39 + rnd() * 0.05) * s,
          h * (0.988 - j * 0.072),
          w * 1.06,
          h * (0.124 + j * 0.081 + rnd() * 0.015),
        )
        c.strokeStyle = 'rgba(241,248,255,' + (0.07 + 0.32 * rnd() ** 4) + ')'
        c.lineWidth = (0.00027 + 0.0023 * rnd() ** 3) * s
        c.stroke()
      }
    }
    c.globalCompositeOperation = 'source-over'
  }
  const observer = new ResizeObserver(() => {
    void Promise.all([materialReady, cityReady]).then(paint)
  })
  observer.observe(canvas)
  return () => {
    stopped = true
    observer.disconnect()
  }
}
