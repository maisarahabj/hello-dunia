// Most Phase 1 boards already render at 2x their design size. Add density only
// where the backing canvas would undersample the actual displayed device pixels.
export function canvasDensity(width, displayWidth, devicePixelRatio = 1) {
  if (!(width > 0) || !(displayWidth > 0)) return 1
  return Math.max(1, Math.min(2, Math.ceil(displayWidth * devicePixelRatio / width)))
}
export function denseScene(Scene, density) {
  if (density === 1) return Scene
  return class extends Scene {
    create(...args) {
      // Origin zero keeps object positions, drag coordinates and hit areas in
      // the same logical world while the backing canvas uses extra pixels.
      const created = super.create?.(...args)
      const camera = this.cameras.main
      camera.setOrigin(0, 0).setZoom(camera.zoom * density).setScroll(0, 0)
      return created
    }
  }
}
