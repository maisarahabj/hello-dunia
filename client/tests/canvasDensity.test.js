import test from 'node:test'
import assert from 'node:assert/strict'
import {canvasDensity,denseScene} from '../src/game/canvasDensity.js'
import {createGameConfig} from '../src/game/createGame.js'
test('Retina density improves small canvases without oversampling existing high resolution boards',()=>{
 assert.equal(canvasDensity(688,688,2),2)
 assert.equal(canvasDensity(1702,830,2),1)
 assert.equal(canvasDensity(774,620,1),1)
 assert.equal(canvasDensity(688,688,4),2)
 const Phaser={AUTO:0,Scale:{FIT:1,CENTER_BOTH:2}}
 assert.equal(createGameConfig(Phaser,null,null).render.antialias,true)
 assert.equal(createGameConfig(Phaser,null,null).pixelArt,false)
})
test('density composes with scene camera zoom and retains world coordinates',()=>{
 class Scene{constructor(){const c=this.cameras={main:{zoom:1,setOrigin(){return this},setZoom(v){this.zoom=v;return this},setScroll(){return this}}};this.camera=c.main}create(){this.camera.setZoom(2)}}
 const Wrapped=denseScene(Scene,2),scene=new Wrapped();scene.create();assert.equal(scene.camera.zoom,4)
 assert.equal(denseScene(Scene,1),Scene)
})
