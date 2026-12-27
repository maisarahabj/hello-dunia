import { resumeActivity } from './homepageProgress.js'

// Navigation uses released activities and existing prerequisite checks, never preview images.
export function levelResumeActivity(data, level) {
  const world = data.worlds.find(world => world.worldId === level.worldId)
  if (!world?.isActive || !level.isActive) return null
  return resumeActivity({
    ...data,
    activities: data.activities.filter(activity => activity.level_id === level.levelId),
    levels: [level],
  })
}

export const WORLD_PRESENTATION = {
  W1: { title: 'Dunia 1: The Basics', icon: 'world1', naturalWidth: 207, width: 30, height: 29 },
  W2: { title: 'Dunia 2: Logic', icon: 'world2', naturalWidth: 214, width: 31, height: 40 },
  W3: { title: 'Dunia 3: OOP', icon: 'world3', naturalWidth: 259, width: 37, height: 35 },
}

export const LEVEL_PRESENTATION = {
  L1: { icon: 'inputOutput', naturalWidth: 207, previews: ['L1.png'] },
  L2: { icon: 'variables', naturalWidth: 208, previews: ['l2.png', 'l2p2.png'] },
  L3: { icon: 'typeCastings', naturalWidth: 207, previews: ['L3.png', 'l2p2-1.png'] },
  L4: { icon: 'mathStrings', naturalWidth: 207, previews: ['l4.png', 'l4p2.png'] },
  L5: { icon: 'boolean', naturalWidth: 214, previews: ['l5.png', 'l5p2.png'] },
  L6: { icon: 'conditionals', naturalWidth: 229, previews: ['l6.png', 'l6p2.png'] },
  L7: { icon: 'loops', naturalWidth: 229, previews: ['L7.png', 'l7p2.png'] },
  L8: { icon: 'arrays', naturalWidth: 229, previews: ['L8.png', 'l8p2.png'] },
  L9: { icon: 'oopBasics', naturalWidth: 237, previews: [] },
  L10: { icon: 'constructors', naturalWidth: 251, previews: [] },
  L11: { icon: 'encapsulation', naturalWidth: 241, previews: [] },
  L12: { icon: 'inheritance', naturalWidth: 218, previews: [] },
}
