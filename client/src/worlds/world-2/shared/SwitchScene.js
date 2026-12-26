import { createRoutePlayback } from './routePlayback.js'
import { LOGIC_ART, animalArt } from './LogicScene.js'
import { switchPlan, SWITCH_BOARD, SWITCH_START } from './switchLogic.js'
import { carFacing } from '../level-6/phase-1/trafficLogic.js'

export function createSwitchScene(Phaser, bridge, config) {
  return class SwitchScene extends Phaser.Scene {
    constructor() { super('L6P102') }
    preload() {
      this.load.image('switch-board', LOGIC_ART.switch)
      for (const value of config.input.available_values) for (const facing of ['left', 'right']) this.load.image(`${value}-${facing}`, animalArt(value, facing, true))
      this.load.on('loaderror', () => { this.failed = true; bridge.dispatchEvent(new Event('asset-error')) })
    }
    create() {
      if (this.failed) return
      this.cameras.main.setOrigin(0, 0).setZoom(2).setScroll(0, 0)
      this.add.image(0, 0, 'switch-board').setOrigin(0).setDisplaySize(SWITCH_BOARD.width, SWITCH_BOARD.height)
      const sprite = this.add.image(...SWITCH_START, 'cat-right').setOrigin(.5, .9).setVisible(false).setDepth(5)
      const canvas = this.game.canvas
      const fit = () => {
        const source = sprite.frame
        const scale = Math.min(62 / source.realWidth, 68 / source.realHeight)
        sprite.setDisplaySize(source.realWidth * scale, source.realHeight * scale)
      }
      let busy = false
      let selectedValue = null
      const playback = createRoutePlayback(this, bridge, () => {
        busy = false
        sprite.setPosition(...SWITCH_START)
        if (selectedValue) { sprite.setTexture(`${selectedValue}-right`).setVisible(true); fit() }
        canvas.dataset.switchArrived = 'false'; canvas.dataset.switchCheck = ''
      })
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const select = ({ detail }) => {
        if (busy) return
        busy = true
        selectedValue = detail.value
        const run = playback.begin()
        sprite.setTexture(`${detail.value}-right`).setPosition(...SWITCH_START).setVisible(true); fit()
        canvas.dataset.switchArrived = 'false'
        const steps = switchPlan(detail.result, config)
        const next = index => {
          if (!playback.isCurrent(run)) return
          const step = steps[index]
          if (step.kind === 'arrived') {
            busy = false; playback.finish(); canvas.dataset.switchArrived = 'true'
            bridge.dispatchEvent(new CustomEvent('arrived', { detail })); return
          }
          if (step.kind === 'check') {
            canvas.dataset.switchCheck = step.branch; canvas.dataset.switchState = step.state
            bridge.dispatchEvent(new CustomEvent('condition', { detail: step }))
            this.time.delayedCall(step.duration, () => next(index + 1)); return
          }
          const [x, y] = step.point
          const facing = carFacing([sprite.x, sprite.y], step.point)
          sprite.setTexture(`${detail.value}-${facing}`); fit()
          canvas.dataset.switchFacing = facing
          canvas.dataset.switchTargetX = String(x); canvas.dataset.switchTargetY = String(y)
          this.tweens.add({ targets: sprite, x, y, ease: 'Linear', duration: reduced ? 50 : Math.max(160, Math.hypot(x - sprite.x, y - sprite.y) * 4), onComplete: () => next(index + 1) })
        }
        next(0)
      }
      bridge.addEventListener('select-value', select)
      this.events.once('shutdown', () => { bridge.removeEventListener('select-value', select); this.tweens.killAll(); this.time.removeAllEvents() })
      bridge.dispatchEvent(new Event('ready'))
    }
  }
}
