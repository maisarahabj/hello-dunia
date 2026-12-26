import { MAIN_PREFIX, MAIN_SUFFIX } from '../../../shared/variablesContract.mjs'
import{randomBytes,randomUUID}from'node:crypto'
import{analyseJava}from'./javaAnalysis.js'
import{executeJava}from'../services/executionService.js'
import{wrapSource,wholeSource}from'../diagnostics/sourceMap.js'
import{validateAmmoState,AMMO_MISSIONS}from'../../../shared/ammoContract.mjs'
export async function executeAmmo(source,activity,config,options={}){
 const wrapped=options.snippet?wrapSource(MAIN_PREFIX,source,'\n'+MAIN_SUFFIX):{sourceCode:source,sourceMap:wholeSource(source)}
 const body=wrapped.sourceCode.replace(/\r\n?/g,'\n'),run=options.executeJava||executeJava
 const metadata=await analyseJava('AmmoSource',body,options.signal,'ammo-analysis-unavailable')
 const[first,...rows]=metadata.trim().split('\n'),[status,loopType]=first.split('\t')
 if(status!=='OK'){
  const result=await run({sourceCode:body},config,options)
  return{...result,sourceMap:wrapped.sourceMap,gameState:null,activityValidation:{passed:false,messages:[]},sourceDiagnostic:{line:null,message:'Keep the ammo and firing variables, and one for, while or do-while loop inside the firing condition. Update ammo, then print its value inside that loop.'}}
 }
 const positions=Object.fromEntries(rows.map(row=>{const[k,v]=row.split('\t');return[k,Number(v)]}))
 if(!AMMO_MISSIONS.includes(loopType)||!['MAIN_START','MAIN_END','INITIAL','ITERATION','UPDATE','OUTPUT'].every(key=>Number.isInteger(positions[key])&&positions[key]>=0&&positions[key]<=body.length))throw new Error('Invalid ammo compiler metadata')
 const nonce=randomBytes(16).toString('hex')
 const start='java.io.PrintStream __wire=System.out;java.io.ByteArrayOutputStream __console=new java.io.ByteArrayOutputStream();System.setOut(new java.io.PrintStream(__console,true,java.nio.charset.StandardCharsets.UTF_8));java.util.ArrayList<Integer> __values=new java.util.ArrayList<>();int __initialAmmo=0,__iterations=0,__before=0;boolean __firing=false,__valid=true;'
 const end=`System.out.flush();java.io.ByteArrayOutputStream __frame=new java.io.ByteArrayOutputStream();java.io.DataOutputStream __out=new java.io.DataOutputStream(__frame);try{__out.write("${nonce}".getBytes(java.nio.charset.StandardCharsets.US_ASCII));__out.writeInt(__initialAmmo);__out.writeInt(ammo);__out.writeBoolean(__firing);__out.writeBoolean(__valid);__out.writeInt(__iterations);__out.writeInt(__values.size());for(int __v:__values)__out.writeInt(__v);byte[] __text=__console.toByteArray();if(__text.length>4096)throw new IllegalStateException("Output limit exceeded");__out.write(__text);}catch(java.io.IOException __failure){throw new RuntimeException(__failure);}__wire.print(java.util.Base64.getEncoder().encodeToString(__frame.toByteArray()));`
 const edits=[{offset:positions.MAIN_START,text:start},{offset:positions.INITIAL,text:'__initialAmmo=ammo;__firing=spacebarButton;'},{offset:positions.ITERATION,text:'if(++__iterations>100)throw new IllegalStateException("Loop exceeds the 100 firing-event limit");__before=ammo;'},{offset:positions.UPDATE,text:'if(ammo!=__before-1)__valid=false;'}, {offset:positions.OUTPUT,text:'__values.add(ammo);'}, {offset:positions.MAIN_END,text:end}]
 let instrumented=body;for(const e of edits.sort((a,b)=>b.offset-a.offset))instrumented=instrumented.slice(0,e.offset)+e.text+instrumented.slice(e.offset)
 const result=await run({sourceCode:instrumented},config,options),response={...result,sourceMap:wrapped.sourceMap,stdout:null,gameState:null,bridgeError:null,activityValidation:null}
 if(result.status.id!==3)return response
 let frame
 try{frame=decodeAmmoFrame(result.stdout,nonce)}catch{response.bridgeFailure=true;return response}
 response.stdout=frame.stdout
 try{
  if(!frame.valid||frame.iterations!==frame.values.length||frame.stdout.replace(/\r\n?/g,'\n')!==frame.values.map(v=>`${v}\n`).join(''))throw new Error('Print the updated ammo once per loop iteration, and decrease it by one before printing.')
  const state=validateAmmoState({kind:'ammo',configId:randomUUID(),loopType,initialAmmo:frame.initialAmmo,finalAmmo:frame.finalAmmo,firingEnabled:frame.firingEnabled,values:frame.values,missionId:null})
  const missions=options.completedMissions??[],exploring=options.completed===true,next=AMMO_MISSIONS.find(id=>!missions.includes(id))
  const required=activity.validation_rules.required_missions.find(m=>m.id===loopType)
  const compulsory=required&&state.initialAmmo===required.initial_ammo&&state.firingEnabled===required.spacebarButton&&state.values.length===required.expected_iterations&&state.finalAmmo===required.expected_final_ammo
  if(!exploring&&(!compulsory||loopType!==next))throw new Error('Review the current step in Your Task. Complete the loop tasks in the shown order and test the full ammunition countdown.')
  state.missionId=compulsory?loopType:null
  response.gameState=state;response.verifiedAmmo={...state,preparedAt:Date.now()}
  response.activityValidation={passed:false,messages:['Run accepted. Activate the canvas and use SPACE to play your Java output.']}
 }catch(error){response.bridgeError=error.message;response.activityValidation={passed:false,messages:[]}}
 return response
}
export function decodeAmmoFrame(stdout,nonce){
 if(typeof stdout!=='string'||stdout.length>12000)throw new Error('Missing ammunition frame')
 const bytes=Buffer.from(stdout,'base64');if(bytes.toString('base64')!==stdout||bytes.length<50||bytes.toString('ascii',0,32)!==nonce||![0,1].includes(bytes[40])||![0,1].includes(bytes[41]))throw new Error('Invalid ammunition frame')
 const count=bytes.readInt32BE(46),offset=50+count*4;if(count<0||count>100||offset>bytes.length||bytes.length-offset>4096)throw new Error('Invalid ammunition sequence length')
 return{initialAmmo:bytes.readInt32BE(32),finalAmmo:bytes.readInt32BE(36),firingEnabled:Boolean(bytes[40]),valid:Boolean(bytes[41]),iterations:bytes.readInt32BE(42),values:Array.from({length:count},(_,i)=>bytes.readInt32BE(50+i*4)),stdout:bytes.toString('utf8',offset)}
}
