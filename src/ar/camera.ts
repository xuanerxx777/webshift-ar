import type { Detector } from './detect.ts'
import { asset, embedded } from './assets.ts'
import type { Result } from './geometry.ts'

export function cameraMessage(error: unknown) {
  const name = (error as Error)?.name
  if (!window.isSecureContext) return '请通过 HTTPS 或 localhost 打开页面，再开启摄像头。'
  if (!navigator.mediaDevices?.getUserMedia) return '当前浏览器不支持摄像头，请在 Chrome 或 Safari 中打开。'
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return '未获得摄像头权限。请在浏览器的网站设置中允许访问，再重试。'
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return '没有找到可用的摄像头，请连接设备后重试。'
  if (name === 'NotReadableError' || name === 'AbortError')
    return '摄像头暂不可用，请关闭其他占用摄像头的应用后重试。'
  return '无法读取摄像头画面，请检查设备后重试。'
}

export class Camera {
  readonly video = document.createElement('video')
  private stream?: MediaStream
  private closed = false
  private timer = 0
  async open(ended: () => void) {
    const v = this.video
    v.muted = true
    v.playsInline = true
    v.autoplay = true
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30, max: 60 },
      },
    })
    if (this.closed) {
      stream.getTracks().forEach((t) => t.stop())
      return false
    }
    this.stream = stream
    stream.getVideoTracks()[0].onended = () => {
      if (!this.closed) ended()
    }
    v.srcObject = stream
    await Promise.race([
      v.play(),
      new Promise((_, reject) => {
        this.timer = window.setTimeout(() => reject(new Error('video timeout')), 8500)
      }),
    ])
    window.clearTimeout(this.timer)
    return !this.closed
  }
  close() {
    this.closed = true
    window.clearTimeout(this.timer)
    this.stream?.getTracks().forEach((t) => t.stop())
    this.video.onresize = null
    this.video.pause()
    this.video.srcObject = null
  }
}

// Hands never wait on the slower body models. Each stream drops frames while busy.
interface LaneState {
  worker: Worker
  lane: 'body' | 'hands'
  lastVideo: number
  sent: number
  busy: boolean
  lag: number
  timer: number
}
export class Inference {
  private lanes: LaneState[] = []
  private detector?: Detector
  private closed = false
  private main = false
  private lastVideo = -1
  private sent = -100
  private timer = 0
  private base = new URL('./', document.baseURI).href
  constructor(
    private onResult: (r: Result) => void,
    private onError: () => void,
  ) {}
  start() {
    try {
      if (!('OffscreenCanvas' in window) || !('createImageBitmap' in window)) return void this.fallback()
      for (const lane of ['hands', 'body'] as const) {
        const worker = new Worker(asset('tracker.js'))
        const state: LaneState = {
          worker,
          lane,
          lastVideo: -1,
          sent: -1,
          busy: true,
          lag: 0,
          timer: window.setTimeout(() => this.fallback(), 15000),
        }
        this.lanes.push(state)
        worker.onerror = () => this.fallback()
        worker.onmessage = ({ data }) => {
          if (this.closed || this.main) return
          if (data.error) {
            console.warn(data.error)
            void this.fallback()
            return
          }
          window.clearTimeout(state.timer)
          state.busy = false
          if (data.result) {
            state.lag = state.lag * 0.78 + 0.22 * (performance.now() - state.sent)
            this.onResult(data.result)
          }
        }
        worker.postMessage({ base: this.base, lane, embedded })
      }
    } catch {
      void this.fallback()
    }
  }
  private release() {
    for (const state of this.lanes) {
      window.clearTimeout(state.timer)
      state.worker.terminate()
    }
    this.lanes = []
  }
  private async fallback() {
    if (this.closed || this.main) return
    this.main = true
    this.release()
    this.timer = window.setTimeout(() => this.fail(), 20000)
    try {
      const { loadDetector } = await import('./detect.ts')
      if (this.closed) return
      const d = await loadDetector(this.base, 'all', embedded)
      if (this.closed) {
        d.close()
        return
      }
      this.detector = d
      window.clearTimeout(this.timer)
    } catch (e) {
      console.warn(e)
      this.fail()
    }
  }
  private fail() {
    if (!this.closed) {
      this.close()
      this.onError()
    }
  }
  sample(video: HTMLVideoElement, t: number) {
    if (this.closed || video.readyState < 2 || document.hidden) return
    if (this.main) {
      if (!this.detector || this.lastVideo === video.currentTime || t - this.sent < 31) return
      this.lastVideo = video.currentTime
      this.sent = t
      try {
        this.onResult(this.detector.detect(video, t, true))
      } catch (e) {
        console.warn(e)
        this.fail()
      }
      return
    }
    for (const state of this.lanes) {
      if (state.busy) {
        if (state.sent > 0 && t - state.sent > 3500) return void this.fallback()
        continue
      }
      const hand = state.lane === 'hands'
      if (video.currentTime === state.lastVideo || t - state.sent < (hand ? 14 : 46)) continue
      state.lastVideo = video.currentTime
      state.sent = t
      state.busy = true
      const maxSide = hand ? (state.lag > 47 ? 648 : 832) : 608
      const ratio = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight))
      const options: ImageBitmapOptions =
        ratio < 0.95
          ? {
              resizeWidth: Math.round(video.videoWidth * ratio),
              resizeHeight: Math.round(video.videoHeight * ratio),
              resizeQuality: 'low',
            }
          : {}
      createImageBitmap(video, options)
        .then((image) => {
          if (this.closed || this.main) {
            image.close()
            return
          }
          state.worker.postMessage({ image, time: t, low: !hand && state.lag > 66 }, [image])
        })
        .catch(() => this.fallback())
    }
  }
  close() {
    this.closed = true
    window.clearTimeout(this.timer)
    this.release()
    this.detector?.close()
  }
}
