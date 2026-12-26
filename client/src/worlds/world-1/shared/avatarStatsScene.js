import { loadPhase2Avatar, preparePhase2Avatar } from '../../../game/phase2Avatar.js'
import { ASSETS } from '../../../lib/assets.js'

const world = ASSETS.worlds.world1.level2.shared

export const avatarSceneConfig = { width: 688, height: 376, transparent: true, backgroundColor: undefined, scale: { mode: 0, autoCenter: 0 } }

// Stationary avatar world shared by the Level 3 and Level 4 Phase 2 games.
export const createAvatarStatsScene = key => Phaser => class AvatarStatsScene extends Phaser.Scene {
  constructor() { super(key) }
  preload() {
    this.load.image('health-sky', world.sky)
    this.load.image('health-ground', world.platformTile)
    loadPhase2Avatar(this)
  }
  create() {
    this.add.image(0, -46, 'health-sky').setOrigin(0).setDisplaySize(688, 688)
    this.add.tileSprite(0, 344, 688, 32, 'health-ground').setOrigin(0).setTileScale(.5)
    const avatarScale = preparePhase2Avatar(this) * 376 / 264
    this.add.image(344, 344, 'p2-standing').setOrigin(.5, 1).setScale(avatarScale)
  }
}
