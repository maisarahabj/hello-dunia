import { ASSETS } from '../../../../lib/assets.js'
import { validateGameState } from '../../../../../../shared/variablesContract.mjs'

const art = ASSETS.worlds.world1.level2.shared
const avatar = ASSETS.shared.characters.platformer

export function createVariablesScene(Phaser, bridge) {
  return class VariablesScene extends Phaser.Scene {
    constructor() { super('L2P2') }
    preload() {
      this.load.image('variables-sky', art.sky)
      this.load.image('variables-ground', art.platformTile)
      this.load.image('variables-idle', avatar.idle)
      for (const direction of ['left', 'right']) for (const [frame, url] of Object.entries(avatar[direction])) this.load.image(`variables-${direction}-${frame}`, url)
    }
    create() {
      this.add.image(0, -46, 'variables-sky').setOrigin(0).setDisplaySize(688, 688)
      this.add.tileSprite(0, 344, 688, 32, 'variables-ground').setOrigin(0).setTileScale(.5)
      const scale = 376 / 264
      this.world = this.add.container((688 - 480 * scale) / 2, 344 - 240 * scale).setScale(scale)
      this.avatar = this.add.sprite(240, 240, 'variables-idle').setOrigin(.5, 1).setScale(40 / 66)
      this.nameLabel = this.add.text(240, 155, '', { fontFamily: 'Ubuntu Mono', fontSize: '13px', fontStyle: 'bold', color: '#000000' }).setOrigin(.5, 1)
      this.world.add([this.avatar, this.nameLabel])
      for (const direction of ['left', 'right']) this.anims.create({ key: `variables-walk-${direction}`, frames: Object.keys(avatar[direction]).map(frame => ({ key: `variables-${direction}-${frame}` })), frameRate: 10, repeat: -1 })
      this.left = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false)
      this.right = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false)
      const canvas = this.game.canvas
      canvas.tabIndex = 0
      canvas.setAttribute('aria-label', 'Variables game preview. Focus here and use left and right arrows to move the avatar.')
      canvas.dataset.applyCount = '0'
      const focus = () => canvas.focus({ preventScroll: true })
      const key = event => { if (event.target === canvas && ['ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault() }
      canvas.addEventListener('pointerdown', focus)
      // Listen after Phaser's window handler, so preventDefault doesn't suppress
      // its key tracking. Only the focused game canvas captures arrow scrolling.
      window.addEventListener('keydown', key)
      const apply = event => {
        // Defense in depth: invalid packets leave the existing sprite unchanged.
        let state
        try { state = validateGameState(event.detail) } catch { return }
        this.state = state
        this.avatar.anims.stop()
        this.avatar.setTexture('variables-idle').setPosition(state.avatarX, state.avatarY).setVisible(state.isVisible)
        this.avatar.setData('moveSpeed', state.moveSpeed)
        this.nameLabel.setText(state.avatarName).setPosition(state.avatarX, state.avatarY - 85).setVisible(state.isVisible)
        canvas.dataset.gameState = JSON.stringify(state)
        canvas.dataset.applyCount = String(Number(canvas.dataset.applyCount) + 1)
        this.running = true
        canvas.dataset.running = 'true'
        this.syncPosition()
      }
      const stop = () => {
        this.running = false
        this.avatar.anims.stop(); this.avatar.setTexture('variables-idle')
        canvas.dataset.running = 'false'
      }
      bridge.addEventListener('apply-state', apply)
      bridge.addEventListener('stop', stop)
      window.addEventListener('blur', stop)
      this.events.once('shutdown', () => {
        bridge.removeEventListener('apply-state', apply); bridge.removeEventListener('stop', stop)
        canvas.removeEventListener('pointerdown', focus); window.removeEventListener('keydown', key)
        window.removeEventListener('blur', stop)
      })
      bridge.dispatchEvent(new Event('ready'))
    }
    syncPosition() {
      this.game.canvas.dataset.avatarX = String(this.avatar.x)
      this.game.canvas.dataset.avatarY = String(this.avatar.y)
      this.game.canvas.dataset.avatarVisible = String(this.avatar.visible)
    }
    update(_time, delta) {
      const direction = this.right?.isDown ? 1 : this.left?.isDown ? -1 : 0
      if (!this.running || !this.state?.isVisible || !direction || document.activeElement !== this.game.canvas || this.state.moveSpeed === 0) {
        if (this.avatar?.anims.isPlaying) { this.avatar.anims.stop(); this.avatar.setTexture('variables-idle') }
        return
      }
      this.avatar.x = Phaser.Math.Clamp(this.avatar.x + direction * this.state.moveSpeed * Math.min(delta, 50) / (1000 / 60), 20, 460)
      this.nameLabel.x = this.avatar.x
      this.avatar.play(`variables-walk-${direction < 0 ? 'left' : 'right'}`, true)
      this.syncPosition()
    }
  }
}
