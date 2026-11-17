// Phaser's base class requires its Phaser runtime; use a factory for lazy-loading.
export function createBaseScene(Phaser, config) {
  return class BaseScene extends Phaser.Scene {
    constructor() { super(config) }
  }
}
