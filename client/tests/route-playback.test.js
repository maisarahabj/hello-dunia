import test from 'node:test'
import assert from 'node:assert/strict'
import { createRoutePlayback } from '../src/worlds/world-2/shared/routePlayback.js'

test('Stop after pause clears the engine pause flags before a different selection starts', () => {
  const bridge = new EventTarget()
  let returned = 0
  let shutdown
  // Phaser pauseAll/resumeAll toggle the manager, including future tweens.
  // killAll only removes tweens and deliberately leaves its pause flag alone.
  const scene = {
    game: { canvas: { dataset: {} } },
    tweens: { paused: false, killAll() {}, pauseAll() { this.paused = true }, resumeAll() { this.paused = false } },
    time: { paused: false, removeAllEvents() {} },
    events: { once(_event, fn) { shutdown = fn } },
  }
  const controller = createRoutePlayback(scene, bridge, () => returned++)
  const send = detail => bridge.dispatchEvent(new CustomEvent('playback', { detail }))
  const stoppedRun = controller.begin()
  send('pause')
  assert.equal(scene.tweens.paused, true)
  assert.equal(scene.time.paused, true)
  send('stop')
  assert.equal(returned, 1)
  assert.equal(scene.tweens.paused, false)
  assert.equal(scene.time.paused, false)
  assert.equal(controller.isCurrent(stoppedRun), false)
  const replacementRun = controller.begin()
  assert.equal(controller.isCurrent(replacementRun), true)
  assert.equal(scene.game.canvas.dataset.playback, 'playing')
  assert.equal(scene.tweens.paused, false)
  send('pause'); send('resume')
  assert.equal(scene.tweens.paused, false)
  assert.equal(scene.time.paused, false)
  shutdown()
  assert.equal(controller.isCurrent(replacementRun), false)
})
