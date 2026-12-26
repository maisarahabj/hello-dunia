import { ASSETS } from '../../../../lib/assets.js'
import { castingSequence } from './phase1Logic.js'

const art = ASSETS.worlds.world1.level3.phase1

export function createCastingScene(Phaser, bridge) {
  return class CastingScene extends Phaser.Scene {
    constructor() { super('L3P1') }
    preload() {
      for (const key of ['background', 'tile', 'thirdTile', 'twoThirdTile', 'redTile', 'reject', 'glow']) this.load.image(`casting-${key}`, art[key])
      for (const [digit, url] of Object.entries(art.numbers)) this.load.svg(`casting-digit-${digit}`, url, { scale: 1 })
    }
    create() {
      this.cameras.main.setOrigin(0, 0).setZoom(2).setScroll(0, 0)
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      this.add.image(0, 0, 'casting-background').setOrigin(0).setScale(814 / this.textures.get('casting-background').getSourceImage().width)
      this.objects = []
      let generation = 0
      let timer
      let glow
      const clear = () => {
        generation++
        timer?.remove(false)
        this.tweens.killAll()
        this.objects.forEach(object => object.destroy())
        this.objects = []
        glow = null
        this.game.canvas.dataset.castingStage = 'idle'
        this.game.canvas.dataset.castingTileCount = '0'
        this.game.canvas.dataset.castingReject = 'false'
        this.game.canvas.dataset.castingOutput = 'false'
      }
      clear()
      const convert = event => {
        clear()
        const run = generation
        const conversion = event.detail
        const steps = castingSequence(conversion)
        const next = index => {
          if (run !== generation || index >= steps.length) return
          const step = steps[index]
          const advance = () => next(index + 1)
          this.game.canvas.dataset.castingStage = step.kind
          const pause = () => {
            if (this.reducedMotion || !step.duration) advance()
            else timer = this.time.delayedCall(step.duration, advance)
          }
          if (step.kind === 'input') this.tiles(conversion.input, 76, 225, 1, -1)
          if (step.kind === 'glow') {
            if (!glow) {
              glow = this.add.image(step.point.x, step.point.y, 'casting-glow').setDisplaySize(23, 23).setDepth(10)
              this.objects.push(glow)
            }
            glow.setPosition(step.point.x, step.point.y).setVisible(true)
          }
          if (step.kind === 'process') glow.setVisible(false)
          if (step.kind === 'tile') {
            const { texture, x, y } = step.tile
            this.objects.push(this.add.image(x, y, `casting-${texture}`).setOrigin(0).setDisplaySize(67, 40))
            this.game.canvas.dataset.castingTileCount = String(Number(this.game.canvas.dataset.castingTileCount) + 1)
          }
          if (step.kind === 'reject') {
            this.objects.push(this.add.image(step.point.x, step.point.y, 'casting-reject').setOrigin(0).setDisplaySize(109, 70))
            this.game.canvas.dataset.castingReject = 'true'
          }
          if (step.kind === 'discard') this.tiles(conversion.discarded, step.point.x, step.point.y, 1, -1)
          if (step.kind === 'output') {
            glow.setVisible(false)
            this.tiles(conversion.display, 412, 55, 1, -1)
            this.game.canvas.dataset.castingOutput = 'true'
          }
          if (step.kind === 'complete') {
            bridge.dispatchEvent(new CustomEvent('conversion-complete', { detail: conversion }))
            return
          }
          if (step.kind === 'move' || step.kind === 'return') {
            if (this.reducedMotion) { glow.setPosition(step.point.x, step.point.y); advance() }
            else this.tweens.add({ targets: glow, x: step.point.x, y: step.point.y, duration: step.duration, ease: 'Sine.easeInOut', onComplete: advance })
          } else pause()
        }
        next(0)
      }
      bridge.addEventListener('convert', convert)
      bridge.addEventListener('clear', clear)
      this.events.once('shutdown', () => { clear(); bridge.removeEventListener('convert', convert); bridge.removeEventListener('clear', clear) })
      bridge.dispatchEvent(new Event('ready'))
    }
    tiles(text, x, y, scale, slope) {
      const container = this.add.container(x, y)
      const size = Math.min(scale, 3 / text.length)
      for (const [i, digit] of [...text].entries()) {
        const tile = this.add.image(i * 34 * size, slope * i * 18 * size, `casting-digit-${digit === '.' ? 'dot' : digit}`).setOrigin(0).setDisplaySize(60.384 * size, 32.64 * size)
        container.add(tile)
      }
      this.objects.push(container)
      return container
    }
  }
}
