// Placeholder renderer ONLY. Replace with megaphone activity after PNGs are approved.
export function createPhase1Scene(Phaser) {
  return class OutputSceneScaffold extends Phaser.Scene {
    constructor() { super('L1P1-scaffold') }
    create() {
      this.add.rectangle(320, 180, 560, 260, 0x31413b).setStrokeStyle(2, 0xbaa674)
      this.add.text(320, 142, 'HELLO DUNIA / L1P1', {
        fontFamily: 'monospace', fontSize: '22px', color: '#ead6a2',
      }).setOrigin(0.5)
      this.add.text(320, 206, 'PHASER MOUNT TEST / NO ASSETS YET', {
        fontFamily: 'monospace', fontSize: '14px', color: '#d8d5c9',
      }).setOrigin(0.5)
    }
  }
}
