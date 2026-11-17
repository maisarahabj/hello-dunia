import { createGreenhouseScene } from '../../../../game/homepage/GreenhouseScene.js'
import { ASSETS } from '../../../../lib/assets.js'
import { addBubble, advanceBubbles } from './phase1Logic.js'

export function createPhase1Scene(Phaser, bridge) {
  const Greenhouse = createGreenhouseScene(Phaser)
  return class OutputScene extends Greenhouse {
    preload() {
      super.preload()
      for (const [direction, url] of Object.entries(ASSETS.shared.characters.avatarTalk)) this.load.image(`talk-${direction}`, url)
    }
    create() {
      super.create()
      this.bubbles = []
      this.bubbleViews = new Map()
      this.bubbleRoot = this.add.container(380, 268).setDepth(5)
      this.game.canvas.dataset.bubbleCount = '0'
      this.game.canvas.dataset.talking = 'false'
      const print = event => {
        this.bubbles = addBubble(this.bubbles, event.detail, performance.now())
        this.syncBubbles(true)
        this.startTalking()
      }
      bridge?.addEventListener('print', print)
      this.events.once('shutdown', () => bridge?.removeEventListener('print', print))
      bridge?.dispatchEvent(new Event('ready'))
    }
    startTalking() {
      this.stopTalking()
      const direction = this.game.canvas.dataset.facing
      this.tweens.killTweensOf(this.avatar)
      this.avatar.anims.stop()
      this.avatar.setTexture(`avatar-${direction}`)
      this.destinationMarker.setVisible(false)
      this.game.canvas.dataset.moving = 'false'
      this.game.canvas.dataset.avatarX = String(this.avatar.x)
      this.game.canvas.dataset.avatarY = String(this.avatar.y)
      if (!ASSETS.shared.characters.avatarTalk[direction] || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      let halfCycles = 0
      this.game.canvas.dataset.talking = 'true'
      this.game.canvas.dataset.mouth = 'open'
      this.avatar.setTexture(`talk-${direction}`)
      this.talkTimer = this.time.addEvent({ delay: 120, repeat: 8, callback: () => {
        halfCycles++
        const open = halfCycles % 2 === 0
        this.avatar.setTexture(`${open ? 'talk' : 'avatar'}-${direction}`)
        this.game.canvas.dataset.mouth = open ? 'open' : 'closed'
        if (halfCycles === 9) this.stopTalking()
      } })
    }
    stopTalking() {
      this.talkTimer?.remove(false)
      this.talkTimer = null
      this.avatar.anims.stop()
      this.avatar.setTexture(`avatar-${this.game.canvas.dataset.facing}`)
      this.game.canvas.dataset.talking = 'false'
      this.game.canvas.dataset.mouth = 'closed'
    }
    syncBubbles(immediate = false) {
      const ids = new Set(this.bubbles.map(bubble => bubble.id))
      for (const [id, view] of this.bubbleViews) {
        if (!ids.has(id)) { this.tweens.killTweensOf(view); view.destroy(); this.bubbleViews.delete(id) }
      }
      for (const bubble of this.bubbles) {
        let view = this.bubbleViews.get(bubble.id)
        if (!view) {
          const text = this.add.text(0, 0, bubble.text, { fontFamily: 'Ubuntu Mono', fontStyle: 'bold', fontSize: '24px', color: '#000000' }).setOrigin(0.5)
          const width = Math.max(170, text.width + 70)
          const background = this.add.graphics().fillStyle(0xffffff).lineStyle(3, 0x745100)
          background.fillRoundedRect(-width / 2, -24, width, 48, 24)
          background.strokeRoundedRect(-width / 2, -24, width, 48, 24)
          view = this.add.container(0, -bubble.rises * 56, [background, text])
          this.bubbleRoot.add(view)
          this.bubbleViews.set(bubble.id, view)
          view.setData('rises', bubble.rises)
        }
        if (view.getData('rises') !== bubble.rises) {
          view.setData('rises', bubble.rises)
          this.tweens.killTweensOf(view)
          if (immediate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) view.y = -bubble.rises * 56
          else this.tweens.add({ targets: view, y: -bubble.rises * 56, duration: 240, ease: 'Sine.Out' })
        }
      }
      this.game.canvas.dataset.bubbleCount = String(this.bubbles.length)
      this.game.canvas.dataset.bubbleRises = this.bubbles.map(bubble => bubble.rises).join(',')
    }
    update() {
      const next = advanceBubbles(this.bubbles, performance.now())
      if (next !== this.bubbles) { this.bubbles = next; this.syncBubbles() }
      this.bubbleRoot.setPosition(Phaser.Math.Clamp(this.avatar.x, 180, 594), Phaser.Math.Clamp(this.avatar.y - 340, 220, 330))
    }
  }
}
