import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {session} from '../../storage/account'
import './suggest.css'
import {useUsage,UsageNote,updateUsage,refreshUsage} from './Usage'

const labels={summary:'Improve summary',bullet:'Retouch this line',talk:'Turn notes into bullets',import:'Suggest section headings'}
type Props={task:keyof typeof labels;source:string;accept:(value:string)=>void}

export function Suggest(props:Props){
  const [open,setOpen]=useState(false)
  if(!props.source.trim()) return null
  return <>
    <button type="button" className="suggest-trigger" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M8 3Q9 10 15 11Q9 12 8 19Q7 12 1 11Q7 10 8 3ZM16 1V7M13 4H19"/>
      </svg>{labels[props.task]}
    </button>
    {open && createPortal(<Review {...props} close={()=>setOpen(false)}/>,document.body)}
  </>
}

function Review({source,task,accept,close}:Props & {close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const pending=useRef<AbortController|null>(null)
  const [job,setJob]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [proposal,setProposal]=useState<string>()
  const [missing,setMissing]=useState<string[]>([])
  const usage=useUsage()
  const reviewing=proposal!==undefined
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>{pending.current?.abort();dialog.close()}
  },[])
  async function generate(){
    if(pending.current) return
    const controller=new AbortController()
    pending.current=controller
    setBusy(true)
    setError('')
    try {
      const response=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json','X-Retouch-Account':session.user?.id??''},
        body:JSON.stringify(job.trim()?{task:'tailor',source,job}:{task,source}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(35000)])})
      const result=await response.json()
      updateUsage(result)
      if(response.status===429 && result.remaining===0) return
      if(!response.ok) return setError(result.error||'Try again later.')
      if(typeof result.text!=='string') throw Error()
      setProposal(result.text)
      setMissing(result.missing??[])
    }catch{
      void refreshUsage()
      if(!controller.signal.aborted) setError('Couldn’t reach AI. You can still edit manually.')
    }finally{
      pending.current=null
      setBusy(false)
    }
  }
  return <dialog className="ai-review" ref={ref} aria-labelledby="ai-title" onCancel={e=>{e.stopPropagation();close()}} onKeyDown={e=>e.stopPropagation()}>
    <header><small>Retouch AI</small><h2 id="ai-title">{reviewing?'Review suggestion':labels[task]}</h2></header>
    {busy && <div className="ai-working" role="status">
      <div role="progressbar" aria-label="Generating suggestion"/>
      {task==='import'?'Looking for missing headings…':job.trim()?'Comparing your text with the job description…':'Drafting your suggestion…'} This can take a few seconds.
    </div>}
    <div className="ai-content">
      <div><strong>Original</strong><p className="ai-source">{source}</p></div>
      {reviewing?<>
        <label>Suggested text<textarea rows={task==='import'?10:5} maxLength={20000} value={proposal} onChange={e=>setProposal(e.target.value)}/></label>
        {missing.length>0 && <p><strong>Missing from this passage</strong><br/>{missing.join(' · ')}<br/>Only add skills you have.</p>}
        <p>{task==='talk'?'Use one line per bullet. ':''}Check all facts before accepting.{task==='import'?' Rebuild sections afterward to update the import.':''}</p>
      </>:<>
        {(task==='bullet'||task==='summary') && <label>Tailor to a job (optional)
          <textarea rows={4} disabled={busy} placeholder="Paste the job description" maxLength={4000} value={job} onChange={e=>setJob(e.target.value)}/>
        </label>}
        <p>Generate sends the text above to OpenRouter and its model providers or Groq. Remove private details first. Your original stays unchanged until you accept.</p>
        {source.trim().length>8000 && <p role="alert">Shorten the original to 8,000 characters to use AI.</p>}
      </>}
      {error && <p role="alert">{error}</p>}
      <UsageNote data={usage}/>
    </div>
    <footer>
      <button type="button" onClick={close}>{reviewing?'Reject':'Cancel'}</button>
      {reviewing?<button type="button" className="primary" disabled={!proposal.trim()} onClick={()=>{accept(proposal.trim());close()}}>Accept</button>:
        <button type="button" className="primary" disabled={busy||usage?.remaining===0||usage===undefined||source.trim().length>8000} onClick={generate}>{busy?'Working…':'Generate'}</button>}
    </footer>
  </dialog>
}
