export const AMMO_MISSIONS=['for','while','do_while']
export const ammoIconCount=ammo=>Math.ceil(Math.max(0,Math.min(100,ammo))/10)
export function validateAmmoState(state){
 if(!state||state.kind!=='ammo'||typeof state.configId!=='string'||!state.configId||!AMMO_MISSIONS.includes(state.loopType)||!Number.isInteger(state.initialAmmo)||state.initialAmmo<0||state.initialAmmo>100||!Number.isInteger(state.finalAmmo)||state.finalAmmo<0||state.finalAmmo>state.initialAmmo||typeof state.firingEnabled!=='boolean'||!Array.isArray(state.values)||state.values.length>100||state.values.length>state.initialAmmo||state.values.some((v,i)=>!Number.isInteger(v)||v!==state.initialAmmo-i-1)||state.finalAmmo!==state.initialAmmo-state.values.length||(!state.firingEnabled&&state.values.length)||![null,...AMMO_MISSIONS].includes(state.missionId))throw new Error('The Java run did not report a valid ammunition sequence.')
 return{kind:'ammo',configId:state.configId,loopType:state.loopType,initialAmmo:state.initialAmmo,finalAmmo:state.finalAmmo,firingEnabled:state.firingEnabled,values:[...state.values],missionId:state.missionId}
}
export class AmmoPlayback{
 constructor(){this.stop()}
 apply(value){this.state=validateAmmoState(value);this.index=0;this.ammo=this.state.initialAmmo;this.output=[]}
 reset(){if(this.state)this.apply(this.state)}
 stop(){this.state=null;this.index=0;this.ammo=100;this.output=[]}
 fire(){if(!this.state?.firingEnabled||this.index>=this.state.values.length||this.ammo<=0)return null;this.ammo=this.state.values[this.index++];this.output.push(this.ammo);return{ammo:this.ammo,index:this.index,finished:this.index===this.state.values.length,configId:this.state.configId,missionId:this.state.missionId}}
}
