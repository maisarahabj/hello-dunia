/** Own playback for a scene, including delayed condition checks and stale callbacks. */
export function createRoutePlayback(scene, bridge, returnToStart) {
  let generation = 0
  let state = 'idle'
  const publish = next => {
    state = next
    scene.game.canvas.dataset.playback = next
    bridge.dispatchEvent(new CustomEvent('playback-state', { detail: next }))
  }
  const cancel = () => {
    generation++
    scene.tweens.killAll()
    // killAll removes tweens but does not reset the manager pause flag.
    scene.tweens.resumeAll()
    scene.time.removeAllEvents()
    scene.time.paused = false
  }
  const control = ({ detail }) => {
    if (detail === 'pause' && state === 'playing') {
      scene.tweens.pauseAll(); scene.time.paused = true; publish('paused')
    } else if (detail === 'resume' && state === 'paused') {
      scene.time.paused = false; scene.tweens.resumeAll(); publish('playing')
    } else if (detail === 'stop') {
      cancel(); returnToStart(); publish('stopped')
    }
  }
  bridge.addEventListener('playback', control)
  scene.events.once('shutdown', () => { bridge.removeEventListener('playback', control); cancel() })
  return {
    begin() {
      generation++
      scene.time.paused = false
      scene.tweens.resumeAll()
      publish('playing')
      return generation
    },
    isCurrent(run) { return run === generation },
    finish() { publish('finished') },
  }
}
