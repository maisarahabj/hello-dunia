import{randomBytes,randomUUID,createHash}from'node:crypto'
import{executeJava}from'../services/executionService.js'
import{analyseMovementSource}from'./movementSource.js'
import{wrapSource}from'../diagnostics/sourceMap.js'
import{validateSwitchMovementState,SWITCH_INPUTS}from'../../../shared/switchMovementContract.mjs'
export async function executeSwitchMovement(source,activity,config,options={}){
 const body=source.replace(/\r\n?/g,'\n'),run=options.executeJava||executeJava
 const analysis=await analyseMovementSource(body,options.signal,true)
 if(analysis.status!=='OK'){
  const{sourceCode,sourceMap}=wrapSource('public class Main {public static void main(String[] args)throws Exception{String keyPressed="unmatched";\n',body,'\n}}')
  const result=await run({sourceCode},config,options)
  return{...result,sourceMap,gameState:null,activityValidation:{passed:false,messages:[]},sourceDiagnostic:{line:null,message:'Use integer player variables followed by one traditional switch on the provided keyPressed String. This activity supports colon-style String cases, break and arithmetic assignments.'}}
 }
 const nonce=randomBytes(16).toString('hex'),unmatched='unmatched_'+randomBytes(8).toString('hex')
 const replacements=Object.entries(analysis.declarations).map(([name,span])=>({start:span.start,end:span.end,text:`(__${name}==null?(${body.slice(span.start,span.end)}):__${name}.intValue())`}))
 replacements.push({start:analysis.end,end:analysis.end,text:' int __startX=avatarX,__startY=avatarY,__speed=avatarSpeed,__jump=jumpHeight,__trace=0,__changed=0,__lastX=avatarX,__lastY=avatarY;'})
 for(const entry of analysis.cases)replacements.push({start:entry.offset,end:entry.offset,text:`__trace|=${1<<entry.index};`})
 for(const offset of analysis.writes)replacements.push({start:offset,end:offset,text:'__changed|=(avatarX!=__lastX||avatarY!=__lastY)?1:0;__lastX=avatarX;__lastY=avatarY;'})
 let instrumented=body
 for(const r of replacements.sort((a,b)=>b.start-a.start))instrumented=instrumented.slice(0,r.start)+r.text+instrumented.slice(r.end)
 const prefix='public class Main {\nstatic int[] __probe(String keyPressed,Integer __avatarX,Integer __avatarY,Integer __avatarSpeed,Integer __jumpHeight)throws Exception{\n'
 const suffix=`
return new int[]{__startX,__startY,__speed,__jump,avatarX,avatarY,__trace,__changed};
}
public static void main(String[] args)throws Exception{
java.io.PrintStream wire=System.out;java.io.ByteArrayOutputStream console=new java.io.ByteArrayOutputStream();System.setOut(new java.io.PrintStream(console,true,java.nio.charset.StandardCharsets.UTF_8));
java.io.ByteArrayOutputStream frame=new java.io.ByteArrayOutputStream();java.io.DataOutputStream out=new java.io.DataOutputStream(frame);out.write("${nonce}".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
try{Integer[][] samples={{null,null,null,null},{17,23,7,61},{-19,9,3,29},{31,12,11,43}};String[] inputs={"left","right","up","down","${unmatched}"};
for(String input:inputs)for(Integer[] sample:samples){console.reset();int[] values=__probe(input,sample[0],sample[1],sample[2],sample[3]);for(int value:values)out.writeInt(value);}
console.reset();__probe("${unmatched}",null,null,null,null);System.out.flush();byte[] output=console.toByteArray();out.writeBoolean(output.length>16384);out.write(output,0,Math.min(16384,output.length));
}finally{wire.print(java.util.Base64.getEncoder().encodeToString(frame.toByteArray()));}
}}
`
 const{sourceCode,sourceMap}=wrapSource(prefix,instrumented,suffix),result=await run({sourceCode},config,options)
 const response={...result,sourceMap,stdout:null,gameState:null,bridgeError:null,activityValidation:null}
 if(result.status.id!==3)return response
 let frame
 try{frame=decodeSwitchFrame(result.stdout,nonce)}catch{response.bridgeFailure=true;return response}
 response.stdout=frame.stdout
 if(frame.truncated)response.truncated=[...new Set([...(result.truncated??[]),'stdout'])]
 try{
  const baseline=frame.probes[0][0],state={kind:'switch',codeVersion:createHash('sha256').update(body).digest('hex'),configId:randomUUID(),initializers:{avatarX:baseline[0],avatarY:baseline[1]},avatarSpeed:baseline[2],jumpHeight:baseline[3],actions:{},completionReady:false}
  const traces=[]
  for(let i=0;i<5;i++){
   const points=frame.probes[i],mask=points[0][6]
   if(points.some(p=>p[6]!==mask)||mask<0||mask>=(1<<analysis.cases.length))throw new Error('The verified case trace was inconsistent.')
   const cases=analysis.cases.filter(c=>mask&(1<<c.index)),labels=cases.map(c=>c.label);traces.push(labels)
   // Only translation-invariant linear combinations of the verified speed and
   // jump settings are replayable locally. All values originate in real Java.
   for(const axis of [0,1]){
    const d=points.map(p=>p[axis+4]-p[axis]),a=(d[1]*29-d[2]*61)/20,b=(7*d[2]-3*d[1])/20
    if(!Number.isInteger(a)||!Number.isInteger(b)||points.some((p,j)=>d[j]!==a*p[2]+b*p[3]))throw new Error('Use relative position calculations based on avatarSpeed or jumpHeight. This expression cannot be safely replayed at the current position.')
   }
   if(i<4){
    const input=SWITCH_INPUTS[i]
    const correct=points.every(p=>p[4]-p[0]===(i===0?-p[2]:i===1?p[2]:0)&&p[5]-p[1]===(i===2?p[3]:0))
    const own=analysis.cases.find(c=>c.label===input)
    state.actions[input]={enabled:true,dx:points[0][4]-points[0][0],dy:points[0][5]-points[0][1],cases:labels,credit:i<3&&correct&&Boolean(own?.break)&&labels.length===1&&labels[0]===input}
   }
  }
  const defaultIndex=analysis.cases.find(c=>c.label==='default')?.index
  const defaultOnly=defaultIndex!==undefined&&[3,4].every(i=>frame.probes[i].every(p=>p[6]===(1<<defaultIndex)&&p[7]===0&&p[4]===p[0]&&p[5]===p[1]))
  state.actions.down.credit=defaultOnly&&!analysis.cases.some(c=>c.label==='down')
  state.completionReady=SWITCH_INPUTS.every(input=>state.actions[input].credit)
  response.gameState=validateSwitchMovementState(state);response.verifiedMovement=response.gameState
  response.activityValidation={passed:false,messages:['Run accepted. Focus the game canvas to test your switch cases.',...SWITCH_INPUTS.map((input,i)=>`${input}: ${traces[i].length?traces[i].join(' → '):'no matching case'}.`)]}
 }catch(error){response.bridgeError=error.message;response.activityValidation={passed:false,messages:[]}}
 return response
}
export function decodeSwitchFrame(stdout,nonce){
 if(typeof stdout!=='string'||stdout.length>65536)throw new Error('Missing frame')
 const bytes=Buffer.from(stdout,'base64'),offset=32+5*4*8*4
 if(bytes.toString('base64')!==stdout||bytes.length<offset+1||bytes.length>offset+16385||bytes.toString('ascii',0,32)!==nonce||![0,1].includes(bytes[offset]))throw new Error('Invalid switch frame')
 return{probes:Array.from({length:5},(_,input)=>Array.from({length:4},(_,sample)=>Array.from({length:8},(_,field)=>bytes.readInt32BE(32+((input*4+sample)*8+field)*4)))),stdout:bytes.toString('utf8',offset+1),truncated:Boolean(bytes[offset])}
}
