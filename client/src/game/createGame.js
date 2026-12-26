export function createGameConfig(Phaser, parent, scene) {
  return {
    type: Phaser.AUTO,
    parent,
    width: 640,
    height: 360,
    backgroundColor: '#1d2423',
    pixelArt: false,
    render: { pixelArt: false, antialias: true, antialiasGL: true, roundPixels: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [scene],
  }
}
