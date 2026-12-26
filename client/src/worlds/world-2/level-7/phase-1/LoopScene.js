import { createRoutePlayback } from '../../shared/routePlayback.js'
import { LOOP_DEFAULTS, javaCondition } from '../../../../../../shared/logicActivities.mjs'

const ROOT = '/assets/worlds/world-2/level-7/phase-1/'
const HOME = [352, 402]
function projectedText(scene, key, x, y, size, colour, slope = -.52) {
  const texture = scene.textures.createCanvas(key, 512, 256)
  const context = texture.getContext()
  scene.add.image(x, y, key).setDisplaySize(256, 128).setDepth(4)
  return value => {
    context.setTransform(1, 0, 0, 1, 0, 0); context.clearRect(0, 0, 512, 256)
    context.translate(256, 128); context.transform(1, slope, 0, 1, 0, 0)
    context.font = `bold ${size * 2}px "Ubuntu Mono", monospace`; context.fillStyle = colour
    const ink = context.measureText(String(value))
    context.fillText(String(value), (ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2, (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2)
    texture.refresh()
  }
}
export function createLoopScene(Phaser, bridge) {
  return class LoopScene extends Phaser.Scene {
    constructor() { super('L7P1') }
    preload() {
      for (const name of ['l7_bg', 'blue_scoreboard', 'yellow_scoreboard', 'goal', 'football']) this.load.image(name, `${ROOT}${name}.png`)
      this.load.on('loaderror', () => { this.failed = true; bridge.dispatchEvent(new Event('asset-error')) })
    }
    create() {
      if (this.failed) return
      this.cameras.main.setOrigin(0, 0).setZoom(2).setScroll(0, 0)
      const fit = (name, x, y, width, bottom = false) => {
        const image = this.add.image(x, y, name).setOrigin(bottom ? .5 : 0, bottom ? 1 : 0)
        image.setScale(width / image.width)
        return image
      }
      fit('l7_bg', 0, 155, 754)
      fit('blue_scoreboard', 92, 327, 61, true)
      fit('yellow_scoreboard', 323, 208, 62, true)
      fit('goal', 486, 350, 134, true).setDepth(3)
      const ball = fit('football', HOME[0] - 12, HOME[1] - 12, 24).setOrigin(.5).setPosition(...HOME).setDepth(5)
      const goalsText = projectedText(this, 'goals-value', 100, 191, 24, '#6aff00')
      const attemptsText = projectedText(this, 'attempts-value', 331, 72, 24, '#6aff00')
      // Brown board corners: (168,249), (245,209), (245,265), (168,305).
      // Centre the glyph ink before projecting; vertical strokes stay vertical.
      const conditionText = projectedText(this, 'condition-symbol', 221, 220, 32, '#111111')
      let busy = false, preview = LOOP_DEFAULTS
      const canvas = this.game.canvas
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const frame = (goals, attempts, stage, condition) => {
        goalsText(goals); attemptsText(attempts)
        canvas.dataset.loopGoals = String(goals); canvas.dataset.loopAttempts = String(attempts); canvas.dataset.loopStage = stage
        bridge.dispatchEvent(new CustomEvent('frame', { detail: { goals, attempts, stage, condition } }))
      }
      const playback = createRoutePlayback(this, bridge, () => {
        busy = false
        ball.setPosition(...HOME).setAngle(0)
        frame(Number.isInteger(preview.start) ? preview.start : 0, 0, 'ready', null)
      })
      const update = ({ detail }) => {
        if (busy) return
        preview = detail
        conditionText(detail.operator)
        frame(Number.isInteger(detail.start) ? detail.start : 0, 0, 'ready', null)
      }
      const play = ({ detail: plan }) => {
        if (busy) return
        busy = true
        const run = playback.begin()
        conditionText(plan.operator); ball.setPosition(...HOME).setAngle(0)
        frame(plan.start, 0, 'ready', plan.initialCondition)
        const wait = callback => this.time.delayedCall(reduced ? 60 : 550, () => { if (playback.isCurrent(run)) callback() })
        const finish = () => {
          if (!playback.isCurrent(run)) return
          busy = false; playback.finish()
          frame(plan.finalGoals, plan.iterations, 'finished', false)
          bridge.dispatchEvent(new CustomEvent('arrived', { detail: plan }))
        }
        const check = (index, callback) => {
          const goals = index ? plan.shots[index - 1].goals : plan.start
          frame(goals, index, 'condition', javaCondition(goals, plan.operator, plan.target))
          wait(callback)
        }
        const shoot = index => {
          if (!playback.isCurrent(run)) return
          const shot = plan.shots[index]
          if (!shot) { finish(); return }
          frame(shot.before, index, 'body', null)
          ball.setPosition(...HOME).setAngle(0)
          this.tweens.add({ targets: ball, x: 484, y: 303, angle: 360, duration: reduced ? 100 : 1000, ease: 'Sine.easeOut', onComplete: () => {
            if (!playback.isCurrent(run)) return
            frame(shot.goals, shot.attempts, 'update', null)
            wait(() => {
              ball.setPosition(...HOME).setAngle(0)
              check(index + 1, () => index + 1 < plan.shots.length ? shoot(index + 1) : finish())
            })
          } })
        }
        if (plan.loopType === 'do_while') shoot(0)
        else check(0, () => plan.shots.length ? shoot(0) : finish())
      }
      bridge.addEventListener('loop-preview', update); bridge.addEventListener('loop-play', play)
      this.events.once('shutdown', () => { bridge.removeEventListener('loop-preview', update); bridge.removeEventListener('loop-play', play) })
      conditionText(LOOP_DEFAULTS.operator); frame(LOOP_DEFAULTS.start, 0, 'ready', null)
      bridge.dispatchEvent(new Event('ready'))
    }
  }
}
