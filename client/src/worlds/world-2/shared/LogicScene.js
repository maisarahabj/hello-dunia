import { trafficPlan, carFacing, BOARD } from '../level-6/phase-1/trafficLogic.js'

const root = '/assets/worlds/world-2'
export const LOGIC_ART = {
  boolean: `${root}/level-5/phase-1/boolean_board_bg.png`,
  leverLeft: `${root}/level-5/phase-1/lever_left.png`,
  leverRight: `${root}/level-5/phase-1/lever_right.png`,
  glowball: `${root}/level-5/phase-1/glowball.png`,
  conditional: `${root}/level-6/phase-1/car/isometric_board_new.png`,
  switch: `${root}/level-6.2/phase-1/switch_bg.png`,
  loop: `${root}/level-7/phase-1/football_bg.png`,
  array: `${root}/level-8/phase-1/array_bg.png`,
}
export const animalArt = (name, facing = 'right', switchActivity = false) => `${root}/${switchActivity ? 'level-6.2' : 'level-8'}/phase-1/${({ tree: 'flower_hedge', television: 'retro_tv' })[name] ?? name}_${facing}.png`
export const carArt = (colour, facing = 'right') => `${root}/level-6/phase-1/car/car_${colour}_${facing}.png`
const loopArt = name => `${root}/level-7/phase-1/${name}.png`
const kindOf = id => ({ L5P1: 'boolean', L6P101: 'conditional', L6P102: 'switch', L7P1: 'loop', L8P1: 'array' })[id]
export const ARRAY_SLOTS = [[189, 496], [245, 468], [304, 435], [363, 403], [420, 372]]
const SWITCH_CHECKS = [[320, 363], [384, 396], [448, 429], [512, 462], [576, 495]]

/** A single instance owns its tweens and bridge listeners until React destroys it. */
export function createLogicScene(Phaser, bridge, activityId, config) {
  const kind = kindOf(activityId)
  return class LogicScene extends Phaser.Scene {
    constructor() { super(`phase1-${activityId}`) }
    preload() {
      this.load.image('board', LOGIC_ART[kind])
      if (kind === 'boolean') for (const key of ['leverLeft', 'leverRight', 'glowball']) this.load.image(key, LOGIC_ART[key])
      if (kind === 'conditional') for (const colour of config.input.available_car_colours) for (const facing of ['left', 'right']) this.load.image(`${colour}-${facing}`, carArt(colour, facing))
      if (kind === 'switch') for (const value of config.input.available_values) for (const facing of ['left', 'right']) this.load.image(`${value}-${facing}`, animalArt(value, facing, true))
      if (kind === 'array') for (const value of config.input.animals) this.load.image(value, animalArt(value))
      if (kind === 'loop') for (const key of ['football', 'goal', 'blue_scoreboard', 'yellow_scoreboard']) this.load.image(key, loopArt(key))
      this.load.on('loaderror', () => { this.failed = true; bridge.dispatchEvent(new CustomEvent('error', { detail: 'An activity image could not load. Refresh to retry.' })) })
    }
    create() {
      if (this.failed) return
      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const boardWidth = kind === 'array' ? 629 : 760
      this.add.image(kind === 'array' ? 66 : 0, 0, 'board').setOrigin(0).setDisplaySize(boardWidth, boardWidth * this.textures.get('board').getSourceImage().height / this.textures.get('board').getSourceImage().width)
      this.dynamic = []
      this.slotSprites = []
      if (kind === 'boolean') {
        this.lever = this.fit('leverLeft', 90, 422, 92)
        this.subject = this.fit('glowball', 90, 422, 30).setVisible(false)
      }
      if (kind === 'conditional') this.subject = this.fit('white-right', 383, 302, 62)
      if (kind === 'switch') this.subject = this.fit('cat-right', 350, 250, 47).setVisible(false)
      if (kind === 'loop') {
        // All geometry is measured against the supplied 754 × 575 Figma environment.
        this.fit('goal', 492, 256, 134).setDepth(3)
        this.fit('blue_scoreboard', 92, 276, 61)
        this.fit('yellow_scoreboard', 323, 160, 62)
        this.subject = this.fit('football', 355, 402, 25).setDepth(4)
      }
      const command = ({ detail }) => this.command(detail)
      bridge.addEventListener('command', command)
      this.events.once('shutdown', () => {
        bridge.removeEventListener('command', command)
        this.time.removeAllEvents(); this.tweens.killAll(); this.dynamic = []; this.slotSprites = []
      })
      bridge.dispatchEvent(new Event('ready'))
    }
    fit(key, x, y, width) {
      const sprite = this.add.image(x, y, key)
      const image = this.textures.get(key).getSourceImage()
      sprite.setDisplaySize(width, width * image.height / image.width)
      return sprite
    }
    move(sprite, points, finish, step) {
      const next = index => {
        if (index >= points.length) { finish(); return }
        const [x, y] = points[index]
        step?.(index, sprite, points[index])
        this.tweens.add({ targets: sprite, x, y, duration: this.reduced ? 45 : Math.max(160, Math.hypot(x - sprite.x, y - sprite.y) * 3), ease: 'Linear', onComplete: () => next(index + 1) })
      }
      next(0)
    }
    done(detail) { bridge.dispatchEvent(new CustomEvent('finished', { detail })) }
    command(detail) {
      if (detail.action === 'pause') { this.tweens.pauseAll(); this.time.paused = true; return }
      if (detail.action === 'resume') { this.tweens.resumeAll(); this.time.paused = false; return }
      if (detail.action === 'stop' || detail.action === 'reset') {
        this.tweens.killAll(); this.time.removeAllEvents(); this.time.paused = false
        if (kind === 'loop') this.subject.setPosition(355, 402)
        return
      }
      if (detail.action === 'restore-array') { this.renderArray(detail.values); return }
      if (kind === 'boolean') {
        const value = detail.value
        this.lever.setTexture(value ? 'leverRight' : 'leverLeft')
        this.subject.setPosition(90, 422).setVisible(true)
        // Walk along the selected letter route, then around the far edge to output.
        const path = value ? [[180, 390], [430, 255], [555, 193], [615, 223]] : [[105, 372], [335, 248], [480, 169], [565, 210], [615, 223]]
        this.move(this.subject, path, () => this.done(detail))
      } else if (kind === 'conditional') {
        // Reuse the established measured branch paths, scaled to this shared canvas.
        const factor = 760 / BOARD.width
        const steps = trafficPlan(detail.result)
        this.subject.setPosition(383, 302).setVisible(true)
        const next = index => {
          const step = steps[index]
          if (!step || step.kind === 'arrived') { this.done(detail); return }
          if (step.kind === 'check') {
            bridge.dispatchEvent(new CustomEvent('condition', { detail: step }))
            this.time.delayedCall(this.reduced ? 30 : 500, () => next(index + 1)); return
          }
          const [x, y] = [step.point[0] * factor, (step.point[1] - BOARD.top) * factor]
          const facing = carFacing([this.subject.x, this.subject.y], [x, y])
          this.subject.setTexture(`${detail.colour}-${facing}`)
          this.subject.setDisplaySize(62, 62 * this.subject.frame.realHeight / this.subject.frame.realWidth)
          this.move(this.subject, [[x, y]], () => next(index + 1))
        }
        next(0)
      } else if (kind === 'switch') {
        const matched = detail.result.index
        this.subject.setTexture(`${detail.value}-right`).setVisible(true).setPosition(325, 245)
        this.subject.setDisplaySize(50, 50 * this.subject.frame.realHeight / this.subject.frame.realWidth)
        const checks = SWITCH_CHECKS.slice(0, matched + 1)
        const [x, y] = SWITCH_CHECKS[matched]
        const path = [[325, 290], ...checks, [x - 90, y + 48], [x - 155, y + 80], [420, 583]]
        this.move(this.subject, path, () => this.done(detail), index => {
          if (index > 0 && index <= matched + 1) bridge.dispatchEvent(new CustomEvent('condition', { detail: { index: index - 1, state: index - 1 === matched ? 'true' : 'false' } }))
        })
      } else if (kind === 'loop') this.playLoop(detail)
      else if (kind === 'array') this.arrayAnimation(detail)
    }
    playLoop(detail) {
      const shots = detail.plan.shots
      let index = 0
      const shot = () => {
        const frame = shots[index]
        if (!frame) { this.done(detail); return }
        bridge.dispatchEvent(new CustomEvent('condition', { detail: { stage: detail.plan.loopType === 'do_while' ? 'body' : 'condition', goals: frame.before, attempts: index } }))
        this.subject.setPosition(355, 402)
        this.move(this.subject, [[470, 304]], () => {
          bridge.dispatchEvent(new CustomEvent('condition', { detail: { stage: 'update', goals: frame.goals, attempts: frame.attempts } }))
          index++
          this.time.delayedCall(this.reduced ? 30 : 350, shot)
        })
      }
      shot()
    }
    renderArray(values) {
      this.slotSprites.forEach(sprite => sprite?.destroy()); this.slotSprites = []
      values.forEach((value, index) => {
        if (value) { const [x, y] = ARRAY_SLOTS[index]; this.slotSprites[index] = this.fit(value, x, y - 5, value === 'dinosaur' ? 50 : 46).setOrigin(.5, 1).setDepth(5) }
      })
    }
    arrayAnimation(detail) {
      const { action, index, value } = detail.evidence
      const [x, y] = ARRAY_SLOTS[index]
      if (action === 'find') {
        const sprite = this.slotSprites[index]
        if (!sprite) { this.renderArray(detail.before); return this.arrayAnimation(detail) }
        this.move(sprite, [[x + 40, y + 20], [x, y - 5]], () => this.done(detail))
        return
      }
      const enter = () => {
        const sprite = this.fit(value, 375, 541, value === 'dinosaur' ? 50 : 46).setOrigin(.5, 1).setDepth(5)
        this.dynamic.push(sprite)
        this.move(sprite, [[270, 499], [x + 80, y + 55], [x, y - 5]], () => {
          sprite.destroy(); this.renderArray(detail.evidence.values); this.done(detail)
        })
      }
      if (action === 'replace' && this.slotSprites[index]) {
        const previous = this.slotSprites[index]
        this.move(previous, [[x + 70, y + 35], [700, 620]], () => { previous.destroy(); enter() })
      } else enter()
    }
  }
}
