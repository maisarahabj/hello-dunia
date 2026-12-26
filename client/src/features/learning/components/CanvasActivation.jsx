import{useEffect,useRef,useState}from'react'
export default function CanvasActivation({enabled,revision}){
 const anchor=useRef(null),[focused,setFocused]=useState(false)
 useEffect(()=>{
  const root=anchor.current?.parentElement;if(!root)return
  const focus=()=>setFocused(document.activeElement===root.querySelector('.game-mount canvas'))
  const blur=()=>setFocused(false)
  root.addEventListener('focusin',focus);root.addEventListener('focusout',focus);window.addEventListener('blur',blur);window.addEventListener('focus',focus)
  focus()
  return()=>{root.removeEventListener('focusin',focus);root.removeEventListener('focusout',focus);window.removeEventListener('blur',blur);window.removeEventListener('focus',focus)}
 },[])
 useEffect(()=>{if(enabled)anchor.current?.parentElement?.querySelector('.game-mount canvas')?.blur()},[enabled,revision])
 return <div ref={anchor} className="canvas-activation-anchor">{enabled&&!focused&&<button className="canvas-activation" onClick={()=>anchor.current.parentElement.querySelector('.game-mount canvas')?.focus({preventScroll:true})}><span>CLICK TO ENABLE<br/>KEYBOARD CONTROLS</span></button>}</div>
}
