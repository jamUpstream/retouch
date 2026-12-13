import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import type {Resume} from '../../domain/resume'
import {findingTitle} from '../../domain/analysis'
import type {Change} from '../../domain/editor'
import {applyFix,locate,proposal,readFixes,saveFixes,type Fix} from '../analyzer/fixes'
import '../ai/suggest.css'
import './reviewFixes.css'

export function useFixes(doc:Resume,change:Change){
  const [items,setItems]=useState(()=>readFixes(doc.id))
  const [current,setCurrent]=useState<number|null>(()=>items.length&&new URLSearchParams(location.search).get('from')==='analyzer'?0:null)
  const started=useRef(current===0)
  useEffect(()=>{
    if(started.current) window.history.replaceState(null,'',location.pathname)
  },[])
  const states=items.map(item=>{
    const {value,missing}=locate(doc,item)
    return missing?'Unavailable':item.skipped?'Skipped':item.accepted&&(item.accepted===value||value!==item.original)?'Accepted':'Review'
  })
  const remaining=states.filter(s=>s==='Review').length
  function finish(value?:string){
    if(current===null) return
    const item=items[current]!
    if(value) change(d=>applyFix(d,item,value))
    const next=items.map((f,i)=>i===current?{...f,accepted:value,skipped:!value}:f)
    setItems(next)
    try{saveFixes(doc.id,next)}catch{ /* Keep the list available in this editor. */ }
    setCurrent(null)
  }
  const selected=current===null?undefined:items[current]
  const checklist=items.length>0&&<section className="fix-list" aria-label="Analyzer checklist">
    <div><strong>Resume review</strong><span role="status">{remaining} left</span></div>
    <progress aria-label="Suggestions reviewed" max={items.length} value={items.length-remaining}/>
    {items.map((item,i)=><button key={i} disabled={states[i]==='Unavailable'} onClick={()=>setCurrent(i)}>
      <strong>{findingTitle(item)}</strong><span>{states[i]}</span>
      <small>{item.advice}</small>
    </button>)}
  </section>
  const modal=selected&&createPortal(<ReviewDialog item={selected} doc={doc} finish={finish} close={()=>setCurrent(null)}/>,document.body)
  return {checklist,modal,remaining,started:started.current,first:items[0]}
}

function ReviewDialog({item,doc,finish,close}:{
  item:Fix;doc:Resume;finish:(value?:string)=>void;close:()=>void
}){
  const ref=useRef<HTMLDialogElement>(null)
  const {value:original,missing}=locate(doc,item)
  const [text,setText]=useState(()=>proposal(doc,item))
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  const limit=item.field==='Section heading'?120:20000
  return <dialog className="ai-review fix-review" aria-labelledby="fix-title" ref={ref}
    onCancel={close} onKeyDown={e=>e.stopPropagation()}>
    <header>
      <div><small>{findingTitle(item)}</small><h2 id="fix-title">Review edit</h2></div>
      <button type="button" className="dialog-close" aria-label="Close review" onClick={close}>×</button>
    </header>
    <div className="ai-content">
      <p>{item.advice}</p>
      {missing?<p role="alert">This line was removed or hidden. Scan again to update your list.</p>:<>
        {original && <div><strong>Current text</strong><p className="ai-source">{original}</p></div>}
        <label>{original?'Suggested edit':'Add '+item.field.toLowerCase()}
          <textarea rows={item.field==='Bullet'||item.field==='Summary'?4:2} maxLength={limit}
            placeholder={'Enter your '+item.field.toLowerCase()} value={text} onChange={e=>setText(e.target.value)}/>
        </label>
        <small>{text.trim()===original.trim()?'Enter your own details to complete this edit.':'Check the wording and facts before accepting. You can undo this edit.'}</small>
      </>}
    </div>
    <footer>
      <button onClick={()=>finish()}>Skip</button>
      <button className="primary" disabled={missing||!text.trim()||text.trim()===original.trim()||text.length>limit}
        onClick={()=>finish(text.trim())}>Accept edit</button>
    </footer>
  </dialog>
}
