import { loadDetector, type Detector } from './detect.ts'
let detector: Detector
self.onmessage = async ({ data }) => {
  try {
    if (data.base) {
      detector = await loadDetector(data.base, data.lane, data.embedded)
      self.postMessage({ ready: true })
    } else {
      const result = detector.detect(data.image, data.time, data.low)
      self.postMessage({ result })
    }
  } catch (err) {
    self.postMessage({ error: String(err) })
  } finally {
    data.image?.close()
  }
}
