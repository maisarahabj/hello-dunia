import { ANIMAL_SPOTS, SLOT_PADS, routeToSlot, stepOutPoint } from './arrayBoard.js'

const ROOT = '/assets/worlds/world-2/level-8/phase-1/'
const UNIT = .625
const at = ([x, y]) => [x * UNIT, y * UNIT]

export function createArrayScene(Phaser, bridge, animals) {
  return class ArrayScene extends Phaser.Scene {
    constructor() { super('L8P1') }
    preload() {
      this.load.image('board', `${ROOT}l8_bg.png`)
      for (const name of animals) this.load.image(name, `${ROOT}${name}_right.png`)
      this.load.on('loaderror', () => { this.failed = true; bridge.dispatchEvent(new Event('asset-error')) })
    }
    create() {
      if (this.failed) return
      this.cameras.main.setOrigin(0, 0).setZoom(2).setScroll(0, 0)
      const board = this.add.image(32, 235, 'board').setOrigin(0)
      board.setScale(1000 * UNIT / 2700)
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const canvas = this.game.canvas
      const stored = SLOT_PADS.map(() => null)
      const place = (name, point) => {
        const sprite = this.add.image(...at(point), name).setOrigin(.5, 1)
        return sprite.setScale(ANIMAL_SPOTS[name].width * UNIT / sprite.width).setDepth(sprite.y)
      }
      const walk = (sprite, points, done) => {
        const step = index => {
          if (index === points.length) { sprite.setFlipX(false); done(); return }
          const [x, y] = at(points[index])
          if (Math.abs(x - sprite.x) > 1) sprite.setFlipX(x < sprite.x)
          this.tweens.add({
            targets: sprite, x, y, ease: 'Linear',
            duration: reduced ? 30 : Math.max(90, Math.hypot(x - sprite.x, y - sprite.y) * 4),
            onUpdate: () => sprite.setDepth(sprite.y), onComplete: () => step(index + 1),
          })
        }
        step(0)
      }
      const clear = () => {
        stored.forEach((sprite, index) => { sprite?.destroy(); stored[index] = null })
        canvas.dataset.arrayValues = JSON.stringify(stored)
      }
      const arrive = event => {
        canvas.dataset.arrayValues = JSON.stringify(event.values)
        bridge.dispatchEvent(new CustomEvent('arrived', { detail: event }))
      }
      const enter = event => {
        const spot = ANIMAL_SPOTS[event.value]
        const sprite = place(event.value, [spot.x, spot.y])
        walk(sprite, routeToSlot(event.value, event.index), () => { stored[event.index] = sprite; arrive(event) })
      }
      const play = ({ detail: event }) => {
        const current = stored[event.index]
        if (event.action === 'find') walk(current, [stepOutPoint(event.index), SLOT_PADS[event.index]], () => arrive(event))
        else if (event.action === 'replace') {
          const spot = ANIMAL_SPOTS[event.previousValue]
          const home = [...routeToSlot(event.previousValue, event.index).slice(0, -1).reverse(), [spot.x, spot.y]]
          walk(current, home, () => { current.destroy(); stored[event.index] = null; enter(event) })
        } else enter(event)
      }
      for (const name of animals) place(name, [ANIMAL_SPOTS[name].x, ANIMAL_SPOTS[name].y])
      clear()
      bridge.addEventListener('clear', clear); bridge.addEventListener('play', play)
      this.events.once('shutdown', () => { bridge.removeEventListener('clear', clear); bridge.removeEventListener('play', play); this.tweens.killAll() })
      bridge.dispatchEvent(new Event('ready'))
    }
  }
}
