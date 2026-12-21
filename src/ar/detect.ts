import { FaceLandmarker, HandLandmarker, PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import type { Result } from './geometry.ts'
import { asset, type AssetMap } from './assets.ts'

export type Lane = 'hands' | 'body' | 'all'
export async function loadDetector(base: string, lane: Lane = 'all', embedded?: AssetMap) {
  const files = await FilesetResolver.forVisionTasks(base + 'wasm')
  if (embedded) {
    const lookup = (url: string) => asset('wasm/' + url.split('/').pop(), embedded, base)
    files.wasmLoaderPath = lookup(files.wasmLoaderPath)
    files.wasmBinaryPath = lookup(files.wasmBinaryPath)
  }
  const opts = (model: string) => ({
    baseOptions: {
      modelAssetPath: asset('models/' + model + '.task', embedded, base),
      delegate: 'CPU' as const,
    },
    runningMode: 'VIDEO' as const,
    minTrackingConfidence: 0.5,
  })
  let hands: HandLandmarker | undefined, pose: PoseLandmarker | undefined, face: FaceLandmarker | undefined
  const close = () => {
    hands?.close()
    pose?.close()
    face?.close()
  }
  try {
    if (lane !== 'body')
      hands = await HandLandmarker.createFromOptions(files, {
        ...opts('hand'),
        numHands: 2,
        minHandDetectionConfidence: 0.48,
        minHandPresenceConfidence: 0.48,
      })
    if (lane !== 'hands') {
      pose = await PoseLandmarker.createFromOptions(files, {
        ...opts('pose'),
        numPoses: 1,
        minPoseDetectionConfidence: 0.46,
        minPosePresenceConfidence: 0.46,
      })
      face = await FaceLandmarker.createFromOptions(files, {
        ...opts('face'),
        numFaces: 1,
        minFaceDetectionConfidence: 0.48,
      })
    }
  } catch (e) {
    close()
    throw e
  }
  let frame = 0
  return {
    close,
    detect(input: ImageBitmap | HTMLVideoElement, t: number, low: boolean): Result {
      const out: Result = { hands: [], bodyOnly: lane === 'body' }
      if (hands) {
        const h = hands.detectForVideo(input, t)
        out.hands = h.landmarks.map((points, i) => ({ points, world: h.worldLandmarks[i] }))
      }
      if (pose && (!low || frame % 2 === 0)) out.pose = pose.detectForVideo(input, t).landmarks[0] ?? []
      if (face && (!low || frame % 2 === 1)) {
        const f = face.detectForVideo(input, t).faceLandmarks[0]
        out.face = f ? [234, 454, 10, 152, 1, 33, 263, 168, 127, 356].map((i) => f[i]) : []
      }
      frame++
      return out
    },
  }
}
export type Detector = Awaited<ReturnType<typeof loadDetector>>
