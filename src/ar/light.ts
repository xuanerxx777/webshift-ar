import { clamp, lerp, type Rig } from './geometry.ts'
import { layer } from './materials.ts'
import { drawSuit } from './suit.ts'

type C = CanvasRenderingContext2D
// Reduce the live background to six diffuse light values. Sample before drawing
// any garment, otherwise the costume would feed back into its own color.
export class SceneLight {
  private probe = layer(12, 8)
  private shape = layer(1, 1)
  private last = -Infinity
  private areas = Array.from({ length: 3 }, () => ({ intensity: 124, warmth: 0 }))
  private supported = true
  private sample(c: C, t: number) {
    if (!this.supported || t - this.last < 262) return
    try {
      this.probe.drawImage(c.canvas, 0, 0, 12, 8)
      const sample = this.probe.getImageData(0, 0, 12, 8).data
      const speed = this.last === -Infinity ? 1 : 0.32
      for (let i = 0; i < 3; i++) {
        let energy = 0,
          temperature = 0
        for (let j = 0; j < 32; j++) {
          const k = (Math.floor(j / 4) * 12 + i * 4 + (j % 4)) * 4
          energy += 0.24 * sample[k] + 0.63 * sample[k + 1] + 0.13 * sample[k + 2]
          temperature += sample[k] - sample[k + 2]
        }
        const a = this.areas[i]
        a.intensity = lerp(a.intensity, energy / 32, speed)
        a.warmth = lerp(a.warmth, temperature / 32, speed)
      }
      this.last = t
    } catch {
      this.supported = false
    }
  }
  render(c: C, rig: Rig, t: number) {
    this.sample(c, t)
    const { width: w, height: h } = c.canvas
    const layer = this.shape
    if (layer.canvas.width !== w || layer.canvas.height !== h) {
      layer.canvas.width = w
      layer.canvas.height = h
    } else layer.clearRect(0, 0, w, h)
    drawSuit(layer, rig)
    layer.save()
    layer.globalCompositeOperation = 'source-atop'
    const shade = layer.createLinearGradient(w * 0.16, 0, w * 0.84, 0)
    for (const [i, a] of this.areas.entries()) {
      const light = clamp((a.intensity - 114) / 136, -1, 1)
      const warm = clamp(a.warmth / 68, -1, 1)
      const base = light > 0 ? 227 : 17
      const tint =
        'rgba(' +
        Math.round(base + warm * 30) +
        ',' +
        base +
        ',' +
        Math.round(base - warm * 32) +
        ',' +
        (0.032 + Math.abs(light) * (light > 0 ? 0.16 : 0.41)) +
        ')'
      shade.addColorStop(i * 0.5, tint)
    }
    layer.fillStyle = shade
    layer.fillRect(0, 0, w, h)
    layer.restore()
    c.drawImage(layer.canvas, 0, 0)
  }
}
