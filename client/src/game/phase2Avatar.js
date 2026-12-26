import { ASSETS } from '../lib/assets.js'

// All Phase 2 poses and walk frames come from this one supplied avatar family.
export const PHASE2_AVATAR = {
  standing: ASSETS.shared.characters.avatar.front,
  sitting: `${import.meta.env.BASE_URL}assets/shared/characters/avatar/sit.png`,
  lying: `${import.meta.env.BASE_URL}assets/shared/characters/avatar/sleep.png`,
  armedLeft: `${import.meta.env.BASE_URL}assets/shared/characters/avatar/gun/left_gun.png`,
  armedRight: `${import.meta.env.BASE_URL}assets/shared/characters/avatar/gun/right_gun.png`,
  equipped: `${import.meta.env.BASE_URL}assets/shared/characters/avatar/gun/front_gun.png`,
}
export function loadPhase2Avatar(scene, { states = false, walking = false, armedRight = false, armedWalking = false } = {}) {
  for (const pose of states ? ['standing','sitting','lying','equipped'] : armedWalking ? ['standing','armedRight','armedLeft'] : armedRight ? ['standing','armedRight'] : ['standing']) scene.load.image(`p2-source-${pose}`, PHASE2_AVATAR[pose])
  if (armedWalking) for (const direction of ['left','right']) for (let frame=2;frame<=5;frame++) scene.load.image(`p2-source-armed-walk-${direction}-${frame}`, `${import.meta.env.BASE_URL}assets/shared/characters/avatar/gun/${direction}_gun_${frame}.png`)
  if (walking) for (const direction of ['left', 'right']) scene.load.image(`p2-source-walk-${direction}`, ASSETS.shared.characters.avatarWalk[direction])
}
export function preparePhase2Avatar(scene, { states = false, walking = false, armedRight = false, armedWalking = false } = {}) {
  function trim(key, image, sx, width, height, factor = 1) {
    const surface = document.createElement('canvas')
    surface.width = Math.round(width * factor); surface.height = Math.round(height * factor)
    const context = surface.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, sx, 0, width, height, 0, 0, surface.width, surface.height)
    const pixels = context.getImageData(0, 0, surface.width, surface.height).data
    let left = surface.width, right = -1, top = surface.height, bottom = -1
    for (let y = 0; y < surface.height; y++) for (let x = 0; x < surface.width; x++) if (pixels[(y * surface.width + x) * 4 + 3] > 8) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y) }
    if (right < left) throw new Error(`The supplied avatar texture ${key} is empty.`)
    const texture = scene.textures.createCanvas(key, right - left + 1, bottom - top + 1)
    texture.context.drawImage(surface, left, top, right - left + 1, bottom - top + 1, 0, 0, right - left + 1, bottom - top + 1)
    texture.refresh()
  }
  for (const pose of states ? ['standing','sitting','lying','equipped'] : armedWalking ? ['standing','armedRight','armedLeft'] : armedRight ? ['standing','armedRight'] : ['standing']) {
    const image = scene.textures.get(`p2-source-${pose}`).getSourceImage()
    trim(`p2-${pose}`, image, 0, image.width, image.height, pose === 'equipped' ? 220 / image.height : 1)
  }
  if (walking) for (const direction of ['left', 'right']) {
    const image = scene.textures.get(`p2-source-walk-${direction}`).getSourceImage()
    for (let frame = 0; frame < 4; frame++) trim(`p2-walk-${direction}-${frame}`, image, frame * 128, 128, 220)
  }
  if (armedWalking) for (const direction of ['left','right']) for (let frame=2;frame<=5;frame++) {
    const image=scene.textures.get(`p2-source-armed-walk-${direction}-${frame}`).getSourceImage()
    trim(`p2-armed-walk-${direction}-${frame}`,image,0,image.width,image.height)
  }
  // Keep the visible standing height used by the existing platformer scenes.
  return (127 * 40 / 66) / scene.textures.get('p2-standing').getSourceImage().height
}
