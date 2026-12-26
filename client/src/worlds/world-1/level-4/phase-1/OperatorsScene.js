const ROOT = '/assets/worlds/world-1/level-4/phase-1'

export function createOperatorsScene(Phaser, bridge, mode) {
  return class OperatorsScene extends Phaser.Scene {
    constructor() { super({ key: `operators-${mode}` }) }
    preload() {
      this.load.image('arithmetic', `${ROOT}/arithmetic/1_bg_arithmetic.png`)
      this.load.svg('coin', `${ROOT}/arithmetic/coin.svg`)
      this.load.image('comparison', `${ROOT}/comparison/2_bg_comparison.png`)
      this.load.image('true', `${ROOT}/comparison/true.png`)
      this.load.image('false', `${ROOT}/comparison/false.png`)
      for (const name of ['3_bg_logical','3_bg_logical_not','lever_left','lever_right','tile_green','tile_red','torch_on','torch_off','arrow_magenta_transparent_908x1276']) this.load.image(name, `${ROOT}/logical/${name}.png`)
      this.load.on('loaderror', () => bridge.dispatchEvent(new Event('asset-error')))
    }
    create() {
      this.cameras.main.setOrigin(0, 0).setZoom(2).setScroll(0, 0)
      const fit = (key, x, y, width) => {
        const sprite = this.add.image(x, y, key).setOrigin(0)
        sprite.setScale(width / sprite.width)
        return sprite
      }
      // Center the actual glyph ink before projecting onto the board plane.
      // A rotation alone tilts vertical strokes and misplaces narrow symbols like !.
      const projectedSymbol = (key, x, y, floor = false) => {
        const texture = this.textures.createCanvas(key, 360, 240)
        const context = texture.getContext()
        const image = this.add.image(x, y, key).setDisplaySize(180, 120)
        return { setPosition: (x, y) => image.setPosition(x, y), setText: value => {
          context.setTransform(1, 0, 0, 1, 0, 0); context.clearRect(0, 0, 360, 240)
          context.translate(180, 120)
          context.transform(1, -.52, floor ? .8 : 0, floor ? .45 : 1, 0, 0)
          context.font = `bold ${floor ? 84 : 104}px "Ubuntu Mono", monospace`
          context.fillStyle = '#101820'
          const bounds = context.measureText(value)
          const cx = (bounds.actualBoundingBoxLeft - bounds.actualBoundingBoxRight) / 2
          const cy = (bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2
          context.fillText(value, cx, cy)
          texture.refresh()
          return image
        } }
      }
      let background, torch, leverA, leverB, tileA, tileB, arrow, symbol, output
      const coins = []
      if (mode === 'arithmetic') {
        fit('arithmetic', 89, 5, 419)
        // Coins illustrate a small whole-number result; larger and fractional
        // results use the same screen's numeric readout in the React layer.
        for (let i = 0; i < 12; i++) coins.push(fit('coin', 161 + (i % 4) * 31, 190 + Math.floor(i / 4) * 30 - (i % 4) * 16, 22).setVisible(false))
      } else if (mode === 'comparison') {
        fit('comparison', 19, 32, 627)
        symbol = projectedSymbol('comparison-symbol', 235, 119)
        symbol.setText('?')
        output = fit('false', 335, 271, 64).setVisible(false)
      } else {
        background = fit('3_bg_logical', -50, 259, 743)
        tileA = fit('tile_red', 102, 496, 81)
        tileB = fit('tile_red', 182, 539, 78)
        leverA = fit('lever_left', 108, 468, 72)
        leverB = fit('lever_left', 198, 513, 68)
        torch = fit('torch_off', 465, 227, 62)
        arrow = fit('arrow_magenta_transparent_908x1276', 257, 282, 112)
        symbol = projectedSymbol('logical-symbol', 376.482, 454.409, true)
        symbol.setText('&&')
        leverA.setInteractive({ useHandCursor: true }).on('pointerdown', () => bridge.dispatchEvent(new Event('toggle-a')))
        leverB.setInteractive({ useHandCursor: true }).on('pointerdown', () => bridge.dispatchEvent(new Event('toggle-b')))
      }
      const state = ({ detail }) => {
        if (mode === 'arithmetic') {
          coins.forEach((coin, index) => coin.setVisible(detail.operators?.includes('%') && Number.isInteger(detail.value) && detail.value >= 0 && detail.value <= coins.length && index < detail.value))
        } else if (mode === 'comparison') {
          symbol.setText(detail.operator)
          output.setTexture(String(detail.value)).setScale(64 / output.width).setVisible(true)
          this.tweens.killTweensOf(output)
          output.setAlpha(.2)
          this.tweens.add({ targets: output, alpha: 1, duration: 240 })
        } else {
          const unary = detail.operator === '!'
          background.setTexture(unary ? '3_bg_logical_not' : '3_bg_logical').setScale(743 / background.width)
          leverA.setTexture(detail.a ? 'lever_right' : 'lever_left').setScale(72 / leverA.width)
          leverB.setTexture(detail.b ? 'lever_right' : 'lever_left').setScale(68 / leverB.width).setVisible(!unary)
          tileA.setTexture(detail.a ? 'tile_green' : 'tile_red').setScale(81 / tileA.width)
          tileB.setTexture(detail.b ? 'tile_green' : 'tile_red').setScale(78 / tileB.width).setVisible(!unary)
          torch.setTexture(detail.value ? 'torch_on' : 'torch_off').setScale(163 / torch.height)
          torch.setPosition(unary ? 429 : 465, unary ? 204 : 227)
          arrow.setVisible(!detail.interacted)
          // NOT is a different crop: its blue platform has a different centre.
          symbol.setPosition(unary ? 317.785 : 376.482, unary ? 436.577 : 454.409)
          symbol.setText(detail.operator)
        }
      }
      bridge.addEventListener('operator-state', state)
      this.events.once('shutdown', () => {
        bridge.removeEventListener('operator-state', state)
        this.load.off('loaderror')
        this.tweens.killAll()
        this.time.removeAllEvents()
      })
      bridge.dispatchEvent(new Event('ready'))
    }
  }
}
