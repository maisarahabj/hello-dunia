import { ASSETS } from '../../../../lib/assets.js'
import { matchFeedback, placeToken, SLOT_LAYOUT, slotAtPoint, TOKEN_LAYOUT } from './phase1Logic.js'

const art = ASSETS.worlds.world1.level2.phase1

export function createMatchingScene(Phaser, bridge, spec) {
  return class MatchingScene extends Phaser.Scene {
    constructor() { super('L2P1') }
    preload() {
      this.load.image('type-board', art.board)
      for (const [key, url] of Object.entries(art.pieces)) this.load.image(`type-${key}`, url)
    }
    create() {
      this.placements = {}
      this.views = new Map()
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      // The surrounding design stage uses a CSS transform. Refresh input bounds
      // before Phaser reads a new drag, including immediately after a resize.
      const canvas = this.game.canvas
      const refreshBounds = () => this.scale.refresh()
      canvas.addEventListener('mousedown', refreshBounds, true)
      canvas.addEventListener('touchstart', refreshBounds, { capture: true, passive: true })
      this.add.image(80, 79, 'type-board').setOrigin(0).setDisplaySize(580, 320.6868896484375)
      for (const token of spec.tokens) {
        const layout = TOKEN_LAYOUT[token.javaType]
        const view = this.add.image(layout.x + layout.width / 2, layout.y + layout.height / 2, `type-${layout.art}`)
          .setDisplaySize(layout.width, layout.height).setDepth(1).setName(token.id)
          .setInteractive({ useHandCursor: true, draggable: true, pixelPerfect: true })
        view.setData('token', token)
        view.setData('home', { x: view.x, y: view.y })
        this.views.set(token.id, view)
      }
      this.input.dragDistanceThreshold = 4
      this.input.on('dragstart', (_pointer, view) => {
        if (view.getData('busy')) return
        this.activeDrag = view
        view.setDepth(3)
        this.game.canvas.dataset.animation = 'dragging'
      })
      this.input.on('drag', (_pointer, view, x, y) => {
        if (this.activeDrag === view && !view.getData('busy')) view.setPosition(x, y)
      })
      this.input.on('dragend', (pointer, view) => {
        if (this.activeDrag !== view) return
        this.activeDrag = null
        this.tryPlacement(view.name, slotAtPoint(pointer.worldX, pointer.worldY))
      })
      const cancel = () => {
        const view = this.activeDrag
        this.activeDrag = null
        if (view) this.tryPlacement(view.name, null)
      }
      this.input.on('pointerupoutside', cancel)
      this.input.on('gameout', cancel)
      window.addEventListener('blur', cancel)
      this.game.canvas.addEventListener('touchcancel', cancel)
      const keyboardPlace = event => this.tryPlacement(event.detail.tokenId, event.detail.slotId)
      bridge.addEventListener('place-token', keyboardPlace)
      this.events.once('shutdown', () => {
        canvas.removeEventListener('mousedown', refreshBounds, true)
        canvas.removeEventListener('touchstart', refreshBounds, true)
        bridge.removeEventListener('place-token', keyboardPlace)
        window.removeEventListener('blur', cancel)
        this.game.canvas.removeEventListener('touchcancel', cancel)
      })
      this.publish('', false)
      bridge.dispatchEvent(new Event('ready'))
    }
    publish(message, complete) {
      this.game.canvas.dataset.matchedCount = String(Object.keys(this.placements).length)
      this.game.canvas.dataset.placements = JSON.stringify(this.placements)
      bridge.dispatchEvent(new CustomEvent('match-state', { detail: { placements: { ...this.placements }, complete, feedback: message } }))
    }
    tryPlacement(tokenId, slotId) {
      const view = this.views.get(tokenId)
      if (!view || view.getData('busy') || Object.values(this.placements).includes(tokenId)) return
      const token = view.getData('token')
      const result = placeToken(spec, this.placements, tokenId, slotId)
      const feedback = matchFeedback(result, token, slotId)
      view.setData('busy', true)
      view.disableInteractive()
      if (result.accepted) {
        this.placements = result.placements
        const slot = SLOT_LAYOUT[slotId]
        this.game.canvas.dataset.lastDrop = 'correct'
        this.game.canvas.dataset.animation = 'snapping'
        this.tweens.add({ targets: view, x: slot.x, y: slot.y, displayWidth: slot.tokenWidth, displayHeight: slot.tokenHeight, duration: this.reducedMotion ? 0 : 200, ease: 'Quad.easeOut', onComplete: () => {
          view.setDepth(2)
          this.game.canvas.dataset.animation = 'idle'
          this.publish(feedback, result.complete)
        } })
      } else {
        this.game.canvas.dataset.lastDrop = result.reason === 'outside' ? 'outside' : 'incorrect'
        this.publish(feedback, result.complete)
        const returnHome = () => {
          this.game.canvas.dataset.animation = 'returning'
          const home = view.getData('home')
          this.tweens.add({ targets: view, x: home.x, y: home.y, duration: this.reducedMotion ? 0 : 220, ease: 'Quad.easeOut', onComplete: () => {
            view.setDepth(1).setData('busy', false)
            view.input.enabled = true
            this.game.canvas.dataset.animation = 'idle'
          } })
        }
        if (result.reason === 'outside' || this.reducedMotion) returnHome()
        else {
          this.game.canvas.dataset.animation = 'shaking'
          this.tweens.add({ targets: view, x: view.x - 8, duration: 45, yoyo: true, repeat: 2, onComplete: returnHome })
        }
      }
    }
  }
}
