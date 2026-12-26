import { COLOURS, BRANCHES } from './trafficLogic.js'
// Source coordinates on l6_bg.png. Both syntaxes share one board and destinations.
export const DECISION_BOARD = { width: 851, height: 1007 * 851 / 1562, top: 180 }
const point = ([x, y]) => [x * 851 / 1562, 180 + y * 851 / 1562]
export const CAR_START = point([790, 260])
export const CAR_END = point([545, 630])
const entry = [[790,260],[940,340],[1030,390],[920,455]]
const branches = [
 { approach:[[730,355],[650,400]], retreat:[[730,355],[920,455]], exit:[[610,400],[540,450],[360,545],[545,630]] },
 { approach:[[870,480],[820,500]], retreat:[[870,480],[920,455]], exit:[[790,500],[720,550],[545,630]] },
 { approach:[[1100,550],[1060,570],[1000,600]], retreat:[[1060,570],[1100,550]], exit:[[970,600],[900,650],[740,740],[500,680],[545,630]] },
 { approach:[[1270,645],[1200,690]], retreat:[], exit:[[1160,690],[1100,740],[860,865],[480,680],[545,630]] },
]
const move = points => points.map(p => ({kind:'move',point:point(p)}))
// One animation input for both activities; lesson syntax never selects a route.
export function carAnimationResult(colour) {
 if (!COLOURS.includes(colour)) throw new Error('Choose an available car colour.')
 const matching = BRANCHES.indexOf(colour)
 return { colour, index: matching < 0 ? 3 : matching, branch: matching < 0 ? 'other' : colour }
}
export function carDecisionPlan(result) {
 if (!Number.isInteger(result.index) || result.index < 0 || result.index > 3) throw new Error('Unsupported car branch')
 const steps=move(entry)
 const indexes=Array.from({length:result.index+1},(_,i)=>i)
 for(const index of indexes){
  const selected=index===result.index,route=branches[index]
  steps.push(...move(route.approach),{kind:'check',index,branch:['blue','green','yellow','other'][index],state:index===3?'executed':selected?'true':'false',duration:selected?900:1500},...move(selected?route.exit:route.retreat))
 }
 return [...steps,{kind:'arrived'}]
}
export function decisionCarFacing(from,to){
 if(to[0]<from[0] && to[1]<from[1])return 'back'
 return to[0]<from[0]?'left':'right'
}
