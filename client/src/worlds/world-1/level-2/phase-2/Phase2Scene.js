import { loadPhase2Avatar, preparePhase2Avatar } from '../../../../game/phase2Avatar.js'
import { validateGameState } from '../../../../../../shared/variablesContract.mjs'

const ORIGIN = { x: 64, y: 350 }
const GRID_SCALE = 1.1
const point = (x, y) => ({ x: ORIGIN.x + x * GRID_SCALE, y: ORIGIN.y - y * GRID_SCALE })

export function createVariablesScene(Phaser, bridge) {
  return class VariablesScene extends Phaser.Scene {
    constructor() { super('L2P2') }
    preload() {
      loadPhase2Avatar(this)
    }
    create() {
      const grid = this.add.graphics().lineStyle(1, 0x9b8044, .3)
      const text = (x, y, value, originX = .5) => this.add.text(x, y, value, {
        fontFamily: 'Ubuntu Mono', fontSize: '17px', color: '#654a15',
      }).setOrigin(originX, .5)
      for (let x = 0; x <= 480; x += 40) {
        const position = point(x, 240)
        grid.lineBetween(position.x, position.y, position.x, ORIGIN.y)
        text(position.x, 365, String(x))
      }
      for (let y = 0; y <= 240; y += 40) {
        const position = point(480, y)
        grid.lineBetween(ORIGIN.x, position.y, position.x, position.y)
        text(52, position.y, String(y), 1)
      }
      grid.lineStyle(2, 0x7e5800, .9)
        .lineBetween(ORIGIN.x, point(0, 240).y, ORIGIN.x, ORIGIN.y)
        .lineBetween(ORIGIN.x, ORIGIN.y, point(480, 0).x, ORIGIN.y)
      text(40, 62, 'Y ↑')
      text(632, 365, 'X →')
      text(440, 28, 'X right · Y up')
      const scale = preparePhase2Avatar(this)
      this.avatar = this.add.sprite(point(80, 0).x, ORIGIN.y, 'p2-standing').setOrigin(.5, 1).setScale(scale)
      this.nameLabel = this.add.text(point(80, 0).x, ORIGIN.y - 85, 'Dunia (80, 0)', {
        fontFamily: 'Ubuntu Mono', fontSize: '16px', fontStyle: 'bold', color: '#654a15',
      }).setOrigin(.5, 1)
      const canvas = this.game.canvas
      const apply = event => {
        let state
        try { state = validateGameState(event.detail) } catch { return }
        const { x, y } = point(state.avatarX, state.avatarY)
        this.avatar.setPosition(x, y).setVisible(state.isVisible)
        this.nameLabel.setText(`${state.avatarName} (${state.avatarX}, ${state.avatarY})`).setVisible(state.isVisible)
        if (y < 110) {
          const left = x > 400
          this.nameLabel.setOrigin(left ? 1 : 0, .5).setPosition(x + (left ? -32 : 32), y - 38)
        } else {
          this.nameLabel.setOrigin(.5, 1).setPosition(Math.max(110, Math.min(560, x)), y - 85)
        }
        Object.assign(canvas.dataset, {
          gameState: JSON.stringify(state), avatarX: String(state.avatarX), avatarY: String(state.avatarY),
          avatarVisible: String(state.isVisible), applyCount: String(Number(canvas.dataset.applyCount) + 1),
        })
      }
      const stop = () => { canvas.dataset.running = 'false' }
      Object.assign(canvas.dataset, { avatarX: '80', avatarY: '0', avatarVisible: 'true', applyCount: '0' })
      bridge.addEventListener('apply-state', apply)
      bridge.addEventListener('stop', stop)
      this.events.once('shutdown', () => {
        bridge.removeEventListener('apply-state', apply)
        bridge.removeEventListener('stop', stop)
      })
      bridge.dispatchEvent(new Event('ready'))
    }
  }
}
