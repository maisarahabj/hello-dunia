import { ASSETS } from '../../lib/assets.js'
import { facingDirection, floorDestination } from './movement.js'
import walkFrames from './walkFrames.json'

export function createGreenhouseScene(Phaser) {
  return class GreenhouseScene extends Phaser.Scene {
    constructor() { super('homepage-greenhouse') }
    preload() {
      this.load.image('greenhouse', ASSETS.shared.backgrounds.greenhouse)
      for (const [direction, url] of Object.entries(ASSETS.shared.characters.avatar)) this.load.image(`avatar-${direction}`, url)
      for (const [direction, url] of Object.entries(ASSETS.shared.characters.avatarWalk)) {
        const { frameWidth, frameHeight } = walkFrames[direction]
        this.load.spritesheet(`walk-${direction}`, url, { frameWidth, frameHeight })
      }
    }
    create() {
      this.add.image(0, 0, 'greenhouse').setOrigin(0).setDisplaySize(774, 741)
      for (const [direction, { frameCount, frameRate }] of Object.entries(walkFrames)) {
        this.anims.create({ key: `walk-${direction}`, frames: this.anims.generateFrameNumbers(`walk-${direction}`, { start: 0, end: frameCount - 1 }), frameRate, repeat: -1 })
      }
      const avatar = this.add.sprite(380, 608, 'avatar-frontRight').setOrigin(0.5, 1)
      this.avatar = avatar
      avatar.on('animationupdate', (_animation, frame) => { this.game.canvas.dataset.walkFrame = String(frame.index) })
      const marker = this.add.ellipse(0, 0, 36, 16, 0xc78b00, 0.25).setStrokeStyle(2, 0x745100).setVisible(false)
      marker.setDepth(0)
      this.destinationMarker = marker
      avatar.setDepth(1)
      const move = (x, y) => {
        const destination = floorDestination(x, y)
        if (!destination) return
        const dx = destination.x - avatar.x
        const dy = destination.y - avatar.y
        if (Math.hypot(dx, dy) < 1) return
        this.stopTalking?.()
        this.tweens.killTweensOf(avatar)
        const direction = facingDirection(dx, dy)
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (reducedMotion) { avatar.anims.stop(); avatar.setTexture(`avatar-${direction}`) }
        else avatar.play(`walk-${direction}`, true)
        marker.setPosition(destination.x, destination.y - 3).setVisible(true)
        this.game.canvas.dataset.facing = direction
        this.game.canvas.dataset.moving = String(!reducedMotion)
        this.tweens.add({ targets: avatar, x: destination.x, y: destination.y,
          duration: reducedMotion ? 0 : Math.hypot(dx, dy) / 0.22, ease: 'Linear',
          onComplete: () => {
            avatar.anims.stop()
            avatar.setTexture(`avatar-${direction}`)
            this.game.canvas.dataset.moving = 'false'
            marker.setVisible(false)
            this.game.canvas.dataset.avatarX = String(avatar.x)
            this.game.canvas.dataset.avatarY = String(avatar.y)
          },
        })
      }
      this.input.on('pointerdown', pointer => {
        // The whole Figma stage scales with the viewport. Convert the actual DOM
        // coordinates so clicks still land on the same tiles after any resize.
        const bounds = this.game.canvas.getBoundingClientRect()
        const event = pointer.event.changedTouches?.[0] ?? pointer.event
        move((event.clientX - bounds.left) * 774 / bounds.width,
          (event.clientY - bounds.top) * 741 / bounds.height)
      })
      this.game.canvas.dataset.facing = 'frontRight'
      this.game.canvas.dataset.moving = 'false'
      this.game.canvas.dataset.avatarX = '380'
      this.game.canvas.dataset.avatarY = '608'
      // Keyboard movement also respects the same walkable tile map.
      this.input.keyboard?.on('keydown', event => {
        const offsets = { ArrowLeft: [-62, 0], ArrowRight: [62, 0], ArrowUp: [0, -62], ArrowDown: [0, 62] }
        if (!offsets[event.key] || document.activeElement !== this.game.canvas) return
        event.preventDefault()
        const [dx, dy] = offsets[event.key]
        move(avatar.x + dx, avatar.y + dy)
      })
      this.game.canvas.tabIndex = 0
      this.game.canvas.setAttribute('aria-label', 'Greenhouse. Click a floor tile to move, or focus here and use the arrow keys.')
    }
  }
}
