import { createRoutePlayback } from '../../shared/routePlayback.js'
import { ASSETS } from '../../../../lib/assets.js'
import { COLOURS, BOARD, ROUTES, trafficPlan, carFacing } from './trafficLogic.js'

export function createTrafficScene(Phaser, bridge, { detachArrow = false } = {}) {
  return class TrafficScene extends Phaser.Scene {
    constructor() { super('L6P1') }
    preload() {
      const art = ASSETS.worlds.world2.level6.phase1
      this.load.image('traffic-board', art.board)
      for (const colour of COLOURS) for (const direction of ['left', 'right']) this.load.image(`traffic-${colour}-${direction}`, art.cars[colour][direction])
      this.load.on('loaderror', () => { this.assetFailed = true; bridge.dispatchEvent(new Event('asset-error')) })
    }
    create() {
      if (this.assetFailed) return
      // Render at 2× logical resolution; the React stage handles viewport scaling.
      this.cameras.main.setOrigin(0, 0).setZoom(2).setScroll(0, 0)
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      let boardKey = 'traffic-board'
      if (detachArrow) {
        // The new source places the arrow under the reference's car palette.
        // Separate that transparent area at render time; keep the original file.
        const source = this.textures.get(boardKey).getSourceImage()
        const composite = this.textures.createCanvas('traffic-board-composite', source.width, source.height)
        const context = composite.context
        context.drawImage(source, 0, 0)
        const scale = source.width / BOARD.width
        context.clearRect(490 * scale, 100 * scale, 90 * scale, 120 * scale)
        composite.refresh()
        boardKey = 'traffic-board-composite'
      }
      this.add.image(0, BOARD.top, boardKey).setOrigin(0).setDisplaySize(BOARD.width, BOARD.height)
      const car = this.add.image(...ROUTES.blue[0], 'traffic-white-right').setOrigin(.5, .85).setDepth(5)
      const fitCar = () => car.setDisplaySize(64, 64 * car.frame.realHeight / car.frame.realWidth)
      fitCar()
      const canvas = this.game.canvas
      let busy = false
      let selectedColour = 'white'
      const playback = createRoutePlayback(this, bridge, () => {
        busy = false
        car.setPosition(...ROUTES.blue[0]).setTexture(`traffic-${selectedColour}-right`); fitCar()
        canvas.dataset.trafficArrived = 'false'; canvas.dataset.trafficCheck = ''
      })
      const select = ({ detail }) => {
        if (busy || !ROUTES[detail.branch]) return
        busy = true
        selectedColour = detail.colour
        const run = playback.begin()
        const steps = trafficPlan(detail)
        car.setPosition(...ROUTES.blue[0]); canvas.dataset.trafficColour = detail.colour
        canvas.dataset.trafficArrived = 'false'; canvas.dataset.trafficCheck = ''
        const next = index => {
          if (!playback.isCurrent(run)) return
          const step = steps[index]
          if (!step) return
          if (step.kind === 'arrived') {
            busy = false; playback.finish(); canvas.dataset.trafficArrived = 'true'
            bridge.dispatchEvent(new CustomEvent('arrived', { detail }))
            return
          }
          if (step.kind === 'check') {
            canvas.dataset.trafficCheck = step.branch
            canvas.dataset.trafficState = step.state
            bridge.dispatchEvent(new CustomEvent('condition', { detail: step }))
            this.time.delayedCall(step.duration, () => next(index + 1))
            return
          }
          const [x, y] = step.point
          const direction = carFacing([car.x, car.y], step.point)
          car.setTexture(`traffic-${detail.colour}-${direction}`); fitCar()
          canvas.dataset.trafficFacing = direction
          canvas.dataset.trafficTargetX = String(x); canvas.dataset.trafficTargetY = String(y)
          this.tweens.add({ targets: car, x, y, duration: reducedMotion ? 60 : Math.max(160, Math.hypot(x - car.x, y - car.y) * 5), ease: 'Linear', onComplete: () => next(index + 1) })
        }
        next(0)
      }
      bridge.addEventListener('select-car', select)
      this.events.once('shutdown', () => { bridge.removeEventListener('select-car', select); this.time.removeAllEvents(); this.tweens.killAll() })
      bridge.dispatchEvent(new Event('ready'))
    }
  }
}
