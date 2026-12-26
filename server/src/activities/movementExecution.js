import { randomBytes, randomUUID } from 'node:crypto'
import { executeJava } from '../services/executionService.js'
import { analyseMovementSource } from './movementSource.js'
import { wrapSource } from '../diagnostics/sourceMap.js'
import { MOVEMENT_INPUTS, validateMovementState } from '../../../shared/movementContract.mjs'

export async function executeMovement(source, activity, config, options = {}) {
  const body=source.replace(/\r\n?/g,'\n'),run=options.executeJava||executeJava
  const analysis=await analyseMovementSource(body,options.signal)
  if(analysis.status!=='OK'){
    const {sourceCode,sourceMap}=wrapSource('public class Main { public static void main(String[] args)throws Exception { boolean leftButton=false,rightButton=false,upButton=false;\n',body,'\n} }')
    const result=await run({sourceCode},config,options)
    return{...result,sourceMap,gameState:null,activityValidation:{passed:false,messages:[]},sourceDiagnostic:{line:null,message:analysis.status==='UNSUPPORTED'?'Use four integer variables followed by one if / else if chain using the provided keyboard booleans. Loops, extra methods and nested conditions are not supported in this activity.':'Review the Java compiler feedback.'}}
  }
  const nonce=randomBytes(16).toString('hex')
  const replacements=Object.entries(analysis.declarations).map(([name,span])=>({start:span.start,end:span.end,text:`(__${name} == null ? (${body.slice(span.start,span.end)}) : __${name}.intValue())`}))
  replacements.push({start:analysis.end,end:analysis.end,text:' int __startX=avatarX, __startY=avatarY, __speed=avatarSpeed, __jump=jumpHeight;'})
  let instrumented=body
  for(const replacement of replacements.sort((a,b)=>b.start-a.start))instrumented=instrumented.slice(0,replacement.start)+replacement.text+instrumented.slice(replacement.end)
  const prefix='public class Main {\nstatic int[] __probe(boolean leftButton,boolean rightButton,boolean upButton,Integer __avatarX,Integer __avatarY,Integer __avatarSpeed,Integer __jumpHeight)throws Exception {\n'
  const suffix=`
return new int[]{__startX,__startY,__speed,__jump,avatarX,avatarY};
}
public static void main(String[] args)throws Exception {
java.io.PrintStream wire=System.out;
java.io.ByteArrayOutputStream console=new java.io.ByteArrayOutputStream();
System.setOut(new java.io.PrintStream(console,true,java.nio.charset.StandardCharsets.UTF_8));
java.io.ByteArrayOutputStream frame=new java.io.ByteArrayOutputStream();java.io.DataOutputStream out=new java.io.DataOutputStream(frame);
out.write("${nonce}".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
try {
Integer[][] samples=new Integer[][]{{null,null,null,null},{17,23,7,61},{-19,9,3,29},{31,12,11,43}};
for(int input=0;input<4;input++)for(int sample=0;sample<4;sample++){
console.reset();Integer[] point=samples[sample];int[] values=__probe(input==1,input==2,input==3,point[0],point[1],point[2],point[3]);for(int value:values)out.writeInt(value);
}
console.reset();__probe(false,false,false,null,null,null,null);System.out.flush();byte[] output=console.toByteArray();out.writeBoolean(output.length>16384);out.write(output,0,Math.min(output.length,16384));
}finally{wire.print(java.util.Base64.getEncoder().encodeToString(frame.toByteArray()));}
}
}
`
  const {sourceCode,sourceMap}=wrapSource(prefix,instrumented,suffix)
  const result=await run({sourceCode},config,options)
  const response={...result,sourceMap,stdout:null,gameState:null,bridgeError:null,activityValidation:null}
  if(result.status.id!==3)return response
  let frame
  try{frame=decodeMovementFrame(result.stdout,nonce)}catch{response.bridgeFailure=true;return response}
  response.stdout=frame.stdout
  if(frame.truncated)response.truncated=[...new Set([...(result.truncated??[]),'stdout'])]
  try{
    const baseline=frame.probes[0][0]
    const state={configId:randomUUID(),initializers:{avatarX:baseline[0],avatarY:baseline[1]},avatarSpeed:baseline[2],jumpHeight:baseline[3],actions:{}}
    for(const point of frame.probes[0])if(point[4]!==point[0]||point[5]!==point[1])throw new Error('The player must stay still when no supported key is pressed. Review the conditional branches.')
    for(let input=0;input<3;input++){
      const name=MOVEMENT_INPUTS[input],probes=frame.probes[input+1]
      const empty=probes.every(point=>point[4]===point[0]&&point[5]===point[1])
      if(empty){state.actions[name]={dx:0,dy:0,enabled:false};continue}
      const sourceBranch=analysis.branches[name]
      const relative=sourceBranch&&(input===2?sourceBranch.vertical:sourceBranch.horizontal)
      if(!relative||!probes.every(point=>point[4]-point[0]===(input===0?-point[2]:input===1?point[2]:0)&&point[5]-point[1]===(input===2?point[3]:0)))throw new Error('Review how each condition changes the current position using the speed or jump variable. Use relative calculations, not fixed destinations.')
      state.actions[name]={dx:input===0?-state.avatarSpeed:input===1?state.avatarSpeed:0,dy:input===2?state.jumpHeight:0,enabled:true}
    }
    response.gameState=validateMovementState(state)
    response.activityValidation={passed:false,messages:['Test the verified movements in the focused game canvas.']}
    response.verifiedMovement=response.gameState
  }catch(error){response.bridgeError=error.message;response.activityValidation={passed:false,messages:[]}}
  return response
}
export function decodeMovementFrame(stdout,nonce){
  if(typeof stdout!=='string'||stdout.length>65536)throw new Error('Missing movement state.')
  const bytes=Buffer.from(stdout,'base64'),offset=32+4*4*6*4
  if(bytes.toString('base64')!==stdout||bytes.length<offset+1||bytes.toString('ascii',0,32)!==nonce||![0,1].includes(bytes[offset])||bytes.length>offset+16385)throw new Error('Invalid movement frame.')
  const probes=Array.from({length:4},(_,input)=>Array.from({length:4},(_,sample)=>Array.from({length:6},(_,field)=>bytes.readInt32BE(32+(input*24+sample*6+field)*4))))
  return{probes,truncated:Boolean(bytes[offset]),stdout:bytes.toString('utf8',offset+1)}
}
