import { ASSETS } from '../../../../lib/assets.js'
import { loadPhase2Avatar, preparePhase2Avatar } from '../../../../game/phase2Avatar.js'
import { BOOLEAN_INITIAL, booleanPose, validateBooleanState } from '../../../../../../shared/booleanContract.mjs'

const world = ASSETS.worlds.world1.level2.shared
export const createBooleanScene = bridge => Phaser => class BooleanScene extends Phaser.Scene {
  constructor() { super('L5P2') }
  preload() {
    this.load.image('boolean-sky', world.sky); this.load.image('boolean-ground', world.platformTile)
    loadPhase2Avatar(this, { states: true })
    this.load.on('loaderror', () => { this.failed = true; bridge.dispatchEvent(new Event('asset-error')) })
  }
  create() {
    if (this.failed) return
    this.add.image(0, -46, 'boolean-sky').setOrigin(0).setDisplaySize(688, 688)
    this.add.tileSprite(0, 344, 688, 32, 'boolean-ground').setOrigin(0).setTileScale(.5)
    const scale = preparePhase2Avatar(this, { states: true }) * 376 / 264
    const avatar = this.add.sprite(344, 344, 'p2-standing').setOrigin(.5, 1).setScale(scale)
    const apply = ({ detail }) => {
      let state
      try { state = validateBooleanState(detail) } catch { return }
      const pose = booleanPose(state)
      // Rest the seated/lying artwork slightly into the platform's top edge.
      avatar.setTexture(`p2-${pose}`).setY(['sitting', 'lying'].includes(pose) ? 350 : 344)
      this.game.canvas.dataset.gameState = JSON.stringify(state)
      this.game.canvas.dataset.pose = pose
      this.game.canvas.dataset.avatarX = String(avatar.x); this.game.canvas.dataset.avatarY = String(avatar.y)
      this.game.canvas.dataset.avatarScale = String(avatar.scaleX)
      this.game.canvas.dataset.ground = String(avatar.getBounds().bottom)
    }
    bridge.addEventListener('apply-state', apply)
    this.events.once('shutdown', () => bridge.removeEventListener('apply-state', apply))
    apply({ detail: BOOLEAN_INITIAL })
    bridge.dispatchEvent(new Event('ready'))
  }
}
