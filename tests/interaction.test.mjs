import test from 'node:test'
import assert from 'node:assert/strict'
import { cover, dist, pt, emptyRig } from '../src/ar/geometry.ts'
import { Gestures, classify, raised, Skeleton } from '../src/ar/motion.ts'
import { demoPose } from '../src/ar/demo.ts'
import { shoot, jetTip, nozzle } from '../src/ar/silk.ts'

const frame = (action = 'weave') => demoPose(1200, 720, 1.1, action)

test('projection applies the same center crop before and after horizontal mirroring', () => {
  for (const [w, h] of [
    [1280, 720],
    [380, 690],
    [1600, 512],
  ]) {
    const p = pt(0.77, 0.26)
    const a = cover(w, h, 1280, 720, true).project(p)
    const b = cover(w, h, 1280, 720, false).project(p)
    assert.ok(Math.abs(a.x + b.x - w) < 0.001)
    assert.equal(a.y, b.y)
    assert.ok(b.x > w / 2 && a.x < w / 2)
  }
})
test('21 landmarks recognize extended, curled and casting fingers across rotations and scales', () => {
  for (const [action, sign] of [
    ['weave', 'open'],
    ['suit', 'cast'],
    ['fire', 'cast'],
    ['reset', 'fist'],
  ]) {
    const h = frame(action).hands[0]
    assert.equal(h.length, 21)
    for (const angle of [0, 0.65, 1.7, 3.14]) {
      const a = Math.cos(angle) * 3,
        b = Math.sin(angle) * 3
      assert.equal(
        classify(h.map((p) => ({ x: p.x * a - p.y * b, y: p.x * b + p.y * a, z: (p.z ?? 0) * 3 }))),
        sign,
      )
    }
  }
  assert.equal(classify([]), 'other')
})
test('raising two hands requires sufficient separation and excludes casting or fists', () => {
  const r = frame()
  assert.equal(raised(r, ['open', 'open'], 720), true)
  assert.equal(raised(r, ['cast', 'open'], 720), false)
  assert.equal(raised(r, ['open', 'fist'], 720), false)
  assert.equal(raised({ ...r, hands: [r.hands[0], r.hands[0]] }, ['open', 'open'], 720), false)
  assert.equal(raised(emptyRig(), [], 720), false)
})
test('brief noise does not start weaving or trigger a transformation', () => {
  const g = new Gestures()
  g.step(['cast'], false, 0)
  g.step(['open'], true, 200)
  g.step(['open'], false, 266)
  assert.equal(g.suited, false)
  assert.equal(g.weaving, false)
  assert.equal(g.step(['open', 'open'], true, 460)?.action, 'weave')
  assert.equal(g.step(['open', 'open'], true, 580), undefined)
  g.step([], false, 670)
  assert.equal(g.weaving, true)
  g.step([], false, 715)
  assert.equal(g.weaving, false)
})
test('one continuous casting gesture can trigger only one action, even across a brief tracking loss', () => {
  for (const side of [0, 1]) {
    const signs = ['other', 'other']
    signs[side] = 'cast'
    const g = new Gestures()
    g.step(signs, false, 0)
    assert.deepEqual(g.step(signs, false, 175), { action: 'suit', side })
    g.step(signs, false, 2000)
    g.step([], false, 2090)
    assert.equal(g.step(signs, false, 2150), undefined)
    g.step([], false, 2450)
    g.step(signs, false, 2790)
    assert.deepEqual(g.step(signs, false, 3000), { action: 'fire', side })
  }
})
test('a continuous one-second fist resets the suit, interrupted fists do not accumulate', () => {
  const g = new Gestures()
  g.suited = true
  g.step(['fist'], false, 20)
  g.step(['fist'], false, 810)
  assert.equal(g.progress, 0.79)
  g.step(['open'], false, 990)
  g.step(['fist'], false, 1230)
  g.step(['fist'], false, 2229)
  assert.equal(g.suited, true)
  assert.equal(g.step(['fist'], false, 2230)?.action, 'reset')
  assert.equal(g.suited, false)
  assert.equal(g.progress, 0)
})
test('wrist association is stable across detection order changes, missing points expire', () => {
  const s = new Skeleton(),
    r = frame()
  const result = { pose: r.pose, face: r.face, hands: r.hands.map((points) => ({ points })) }
  s.update(result, (p) => p, 10, 720)
  s.update({ ...result, hands: [...result.hands].reverse() }, (p) => p, 45, 720)
  assert.ok(dist(s.read(55).hands[0][0], r.pose[15]) < 0.1)
  assert.equal(s.read(180).hands[0].length, 21)
  assert.deepEqual(s.read(400), emptyRig())
})
test('shots start between palm and wrist and form distinct multi-ring meshes', () => {
  const h = frame('fire').hands[0]
  const a = shoot(h, 0, 1200, 720, 940),
    b = shoot(h, 0, 1200, 720, 1777)
  assert.ok(dist(a.origin, h[0]) < dist(h[0], h[9]))
  assert.ok(a.nodes.length >= 13 && a.nodes.every((row) => row.length === 7))
  assert.notDeepEqual(a.nodes, b.nodes)
})

test('between detections the rendered hand eases toward the filtered landmarks', () => {
  const s = new Skeleton(),
    r = frame(),
    hand = r.hands[0]
  s.update({ hands: [{ points: hand }] }, (p) => p, 0, 720)
  const start = s.read(1).hands[0][0].x
  const next = hand.map((p) => ({ ...p, x: p.x + 22 }))
  s.update({ hands: [{ points: next }] }, (p) => p, 76, 720)
  const mid = s.read(94, true).hands[0][0].x,
    end = s.read(140, true).hands[0][0].x
  assert.ok(start < mid && mid < end && end <= start + 22)
})

test('the nozzle is fixed to the palm heel and shots always travel upward even with an inverted hand', () => {
  for (const [w, h] of [
    [390, 800],
    [1440, 680],
    [1080, 1080],
  ]) {
    for (const rot of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const hand = frame('fire').hands[0]
      const p = hand.map((a) => {
        const x = a.x - hand[0].x,
          y = a.y - hand[0].y
        return pt(
          w * 0.42 + Math.cos(rot) * x + Math.sin(rot) * y,
          h * 0.79 + Math.cos(rot) * y - Math.sin(rot) * x,
        )
      })
      const shot = shoot(p, 0, w, h, 450)
      assert.deepEqual(shot.origin, nozzle(p))
      assert.ok(shot.center.y < shot.origin.y - 0.4 * h)
      let prev = shot.origin
      for (let i = 1; i <= 12; i++) {
        const next = jetTip(shot, (shot.travel * i) / 12)
        assert.ok(next.y < prev.y)
        prev = next
      }
      assert.ok(dist(prev, shot.center) < 1e-6)
    }
  }
})
test('strong gestures fire immediately and remain latched until relaxed', () => {
  const g = new Gestures()
  g.suited = true
  assert.equal(g.step(['cast'], false, 0, [true])?.action, 'fire')
  assert.equal(g.step(['cast'], false, 390, [true]), undefined)
  g.step(['open'], false, 450)
  assert.equal(g.step(['cast'], false, 480, [true])?.action, 'fire')
})
test('body-only frames cannot clear hand tracking and mixed poses need confirmation', () => {
  const g = new Gestures()
  g.suited = true
  assert.equal(g.step(['cast'], false, 0, [false]), undefined)
  assert.equal(g.step(['cast'], false, 28, [false])?.action, 'fire')
  const s = new Skeleton(),
    r = frame()
  s.update({ hands: r.hands.map((points) => ({ points })) }, (p) => p, 10, 720)
  s.update({ bodyOnly: true, hands: [], pose: r.pose }, (p) => p, 22, 720)
  assert.equal(s.read(24).hands[0].length, 21)
  assert.equal(s.observations(24)[0], 'open')
})
