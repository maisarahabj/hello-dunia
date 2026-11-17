export const FLOOR = [{ x: 388, y: 400 }, { x: 698, y: 555 }, { x: 388, y: 710 }, { x: 78, y: 555 }]
export const TILES = Array.from({ length: 25 }, (_, index) => {
  const column = index % 5 + 0.5
  const row = Math.floor(index / 5) + 0.5
  return { x: 388 + (column - row) * 62, y: 400 + (column + row) * 31 }
})

export function floorDestination(x, y) {
  if (Math.abs(x - 388) / 310 + Math.abs(y - 555) / 155 > 1) return null
  return TILES.reduce((nearest, tile) => Math.hypot(tile.x - x, tile.y - y) < Math.hypot(nearest.x - x, nearest.y - y) ? tile : nearest)
}

export function facingDirection(dx, dy) {
  const directions = ['right', 'frontRight', 'front', 'frontLeft', 'left', 'backLeft', 'back', 'backRight']
  return directions[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]
}
