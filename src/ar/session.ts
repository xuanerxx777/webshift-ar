import { Camera, Inference, cameraMessage } from './camera'
import { cover, emptyRig, type Rig } from './geometry'
import { actions, Gestures, raised, Skeleton, type Action } from './motion'
import { Effects } from './fx'
import { demoPose } from './demo'
import { demoBackdrop } from './scene'
import { city } from './materials'

export type Preferences = { mirror: boolean; fx: boolean; sound: boolean }
export type Status = {
  load: 'loading' | 'ready' | 'failed'
  face: boolean
  pose: boolean
  hands: number
  suited: boolean
  weaving: boolean
  progress: number
  action?: Action
}
export const initial: Status = {
  load: 'loading',
  face: false,
  pose: false,
  hands: 0,
  suited: false,
  weaving: false,
  progress: 0,
}

export class Sound {
  private audio?: AudioContext
  enable() {
    try {
      this.audio ??= new AudioContext()
      void this.audio.resume().catch(() => {})
    } catch {
      /* Audio output is optional. */
    }
  }
  play(action: Action) {
    const ctx = this.audio
    if (!ctx || ctx.state !== 'running') return
    const t = ctx.currentTime
    if (action === 'fire' || action === 'weave') {
      const duration = action === 'fire' ? 0.245 : 0.4
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain()
      source.buffer = buffer
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(action === 'fire' ? 1250 : 4900, t)
      filter.frequency.exponentialRampToValueAtTime(7600, t + 0.046)
      filter.frequency.exponentialRampToValueAtTime(870, t + duration)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(action === 'fire' ? 0.37 : 0.098, t + 0.009)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      source.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      source.start(t)
      return
    }
    const notes = {
      suit: [196, 294, 392, 784],
      fire: [860, 480, 277],
      weave: [698, 1047, 1396],
      reset: [392, 294, 147],
    }[action]
    notes.forEach((freq, i) => {
      const start = t + i * 0.074
      const o = ctx.createOscillator(),
        amp = ctx.createGain()
      o.type = i === 0 ? 'triangle' : 'sine'
      o.frequency.setValueAtTime(freq * 0.8, start)
      o.frequency.exponentialRampToValueAtTime(freq, start + 0.054)
      amp.gain.setValueAtTime(0, start)
      amp.gain.linearRampToValueAtTime(0.062, start + 0.018)
      amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.39)
      o.connect(amp)
      amp.connect(ctx.destination)
      o.start(start)
      o.stop(start + 0.4)
    })
  }
  close() {
    void this.audio?.close().catch(() => {})
    this.audio = undefined
  }
}
type Events = {
  onReady: () => void
  onError: (msg: string) => void
  onStatus: (status: Status) => void
  onAction: (action: Action) => void
}

export class Session {
  private canvas: HTMLCanvasElement
  private c: CanvasRenderingContext2D
  private camera?: Camera
  private inference?: Inference
  private lastFrame = 0
  private frame = 0
  private ended = false
  private effects = new Effects()
  private startedAt = 0
  private gesture = new Gestures()
  private skeleton = new Skeleton()
  private status = { ...initial }
  private lastStatus = ''
  private sampleAt = 0
  private recognitionAt = -Infinity
  private demoAction: Action = 'weave'
  private triggered = false
  private background?: HTMLCanvasElement
  private cityLoaded = false
  private actionUntil = 0
  private previousMirror = true
  private prefs: Preferences
  private events: Events
  playing = true
  private pausedAt = 0
  private pauseTime = 0
  constructor(canvas: HTMLCanvasElement, prefs: Preferences, events: Events) {
    this.canvas = canvas
    this.prefs = prefs
    this.events = events
    const c = canvas.getContext('2d', { alpha: false })
    if (!c) throw new Error('Canvas 2D unavailable')
    this.c = c
  }
  async live() {
    const cam = (this.camera = new Camera())
    try {
      const open = await cam.open(() => this.error('摄像头连接已断开，请重新连接。'))
      if (!open || this.ended) return
      cam.video.onresize = () => {
        this.canvas.parentElement?.style.setProperty(
          '--video-ratio',
          String(cam.video.videoWidth / cam.video.videoHeight),
        )
      }
      this.canvas.parentElement?.style.setProperty(
        '--video-ratio',
        String(cam.video.videoWidth / cam.video.videoHeight),
      )
      this.events.onReady()
      this.resize()
      this.inference = new Inference(
        (result) => {
          if (this.ended) return
          const { width: w, height: h } = this.canvas
          const v = cam.video
          if (!v.videoWidth) return
          const t = performance.now()
          const projection = cover(w, h, v.videoWidth, v.videoHeight, this.prefs.mirror)
          if (!result.bodyOnly) this.status.load = 'ready'
          this.skeleton.update(result, projection.project, t, h)
          if (result.bodyOnly) return
          if (t - this.recognitionAt > 430) {
            // A suspended tab should not count as holding a gesture.
            const suited = this.gesture.suited
            this.gesture = new Gestures()
            this.gesture.suited = suited
          }
          this.recognitionAt = t
          const rig = this.skeleton.read(t)
          const signs = this.skeleton.observations(t)
          const event = this.gesture.step(signs, raised(rig, signs, h), t, this.skeleton.certain)
          if (event) this.trigger(event.action, rig, event.side, t)
        },
        () => {
          this.status.load = 'failed'
        },
      )
      this.inference.start()
      this.frame = requestAnimationFrame(this.draw)
    } catch (err) {
      if (!this.ended) this.error(cameraMessage(err))
    }
  }
  demo(action: Action) {
    this.select(action)
    this.frame = requestAnimationFrame(this.draw)
  }
  toggle() {
    this.playing = !this.playing
    if (!this.playing) this.pausedAt = performance.now()
    else this.pauseTime += performance.now() - this.pausedAt
    return this.playing
  }
  select(action: Action) {
    this.playing = true
    this.demoAction = action
    this.startedAt = performance.now()
    this.pauseTime = 0
    this.triggered = false
    this.effects = new Effects()
    this.status = { ...initial, load: 'ready', action }
    this.report()
  }
  private report() {
    const value = JSON.stringify(this.status)
    if (value !== this.lastStatus) {
      this.events.onStatus({ ...this.status })
      this.lastStatus = value
    }
  }
  private trigger(action: Action, rig: Rig, side: number, now: number) {
    this.effects.begin(action, rig, side, now, this.canvas.width, this.canvas.height)
    this.events.onAction(action)
    this.status.action = action
    this.actionUntil = now + 1450
  }
  private renderDemo(t: number, w: number, h: number) {
    if (!this.background || (!this.cityLoaded && city.naturalWidth > 0)) {
      this.cityLoaded = city.naturalWidth > 0
      const bg = (this.background = document.createElement('canvas'))
      bg.width = w
      bg.height = h
      demoBackdrop(bg.getContext('2d')!, w, h)
    }
    this.c.drawImage(this.background, 0, 0)
    const action = this.demoAction,
      age = t - this.startedAt
    const rig = demoPose(w, h, t / 1000, action, age)
    const delay = { weave: 0, suit: 290, fire: 185, reset: 1050 }[action]
    if (!this.triggered && age >= delay) {
      this.trigger(action, rig, 0, t)
      this.triggered = true
    }
    this.status.progress = action === 'reset' && !this.triggered ? Math.max(0, age / 1050) : 0
    this.status.suited =
      action === 'suit' ? this.triggered : action === 'reset' ? !this.triggered : action === 'fire'
    this.effects.render(this.c, rig, t, this.status.suited, action === 'weave', true, this.prefs.fx)
    if (age > { weave: 4300, suit: 3300, fire: 2700, reset: 3400 }[action]) {
      this.select(actions[(actions.indexOf(action) + 1) % actions.length])
    }
  }
  private renderLive(t: number, w: number, h: number) {
    const v = this.camera!.video,
      c = this.c
    if (v.readyState >= 2 && v.videoWidth > 0) {
      const { x, y, width, height } = cover(w, h, v.videoWidth, v.videoHeight, this.prefs.mirror)
      c.save()
      if (this.prefs.mirror) {
        c.translate(w, 0)
        c.scale(-1, 1)
      }
      c.drawImage(v, x, y, width, height)
      c.restore()
      this.inference?.sample(v, t)
    } else return
    const rig = this.status.load === 'ready' ? this.skeleton.read(t, true) : emptyRig()
    const { suited, weaving, progress } = this.gesture
    this.effects.render(c, rig, t, suited, weaving, false, this.prefs.fx)
    Object.assign(this.status, {
      face: !!rig.face.length,
      pose: !!rig.pose.length,
      hands: rig.hands.filter((h) => h.length).length,
      suited,
      weaving,
      progress,
      action: t > this.actionUntil ? undefined : this.status.action,
    })
  }
  private resize() {
    const canvas = this.canvas
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      2,
      1920 / (canvas.clientWidth || 1),
      1600 / (canvas.clientHeight || 1),
    )
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr)),
      h = Math.max(2, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h || this.prefs.mirror !== this.previousMirror) {
      canvas.width = w
      canvas.height = h
      this.previousMirror = this.prefs.mirror
      this.background = undefined
      this.skeleton = new Skeleton()
    }
  }
  private draw = (t: number) => {
    if (this.ended) return
    this.frame = requestAnimationFrame(this.draw)
    if (!this.playing || document.hidden || t - this.lastFrame < 14) return
    this.lastFrame = t
    try {
      this.resize()
      const { width: w, height: h } = this.canvas
      if (this.camera) this.renderLive(t, w, h)
      else this.renderDemo(t - this.pauseTime, w, h)
      if (t - this.sampleAt >= 80) {
        this.sampleAt = t
        this.report()
      }
    } catch (err) {
      console.error(err)
      this.error('画面合成中断，已安全退出。请重试。')
    }
  }
  private error(msg: string) {
    this.close()
    this.events.onError(msg)
  }
  close() {
    if (this.ended) return
    this.ended = true
    cancelAnimationFrame(this.frame)
    this.inference?.close()
    this.camera?.close()
  }
}
