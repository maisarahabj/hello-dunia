// Coordinates share one 1000-unit space, measured on array_bg.png and the approved L8 layout.
export const ANIMAL_SPOTS = {
  pig: { x: 489, y: 861, width: 71 },
  dog: { x: 552, y: 827, width: 63 },
  penguin: { x: 617, y: 804, width: 53 },
  duck: { x: 676, y: 768, width: 65 },
  cat: { x: 744, y: 744, width: 77 },
  dinosaur: { x: 817, y: 705, width: 98 },
}
export const SLOT_PADS = [[203, 716], [298, 668], [392, 620], [488, 573], [582, 526]]
const NODES = [[300, 763], [397, 716], [492, 668], [587, 621]]
const CORNER = [676, 573]
const GATE = [392, 803]

/** Walk from an animal's place, through the pen gate and along the wires to one slot. */
export function routeToSlot(animal, index) {
  const spot = ANIMAL_SPOTS[animal], pad = SLOT_PADS[index]
  if (!spot || !pad) throw new Error('Unknown animal or slot.')
  // The pen aisle runs parallel to its walls: one unit up for every two across.
  const aisle = [spot.x - 48, GATE[1] - (spot.x - 48 - GATE[0]) / 2 + 48]
  return [aisle, [440, 827], GATE, ...NODES.slice(0, index + 1), ...(index === 4 ? [CORNER] : []), pad]
}
/** A short trip off the pad, along its own wire, for reading a stored value. */
export const stepOutPoint = index => index === 4 ? CORNER : NODES[index]
