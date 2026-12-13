import {useEffect,useRef,useState} from 'react'
import type {analyze,Finding} from '../../domain/analysis'
import {session} from '../../storage/account'
import {readUsage,type Usage} from '../ai/Usage'

type Report=ReturnType<typeof analyze>
export function useScan(){
  const [busy,setBusy]=useState(false)
  const [usage,setUsage]=useState<Usage>()
  const [now,setNow]=useState(Date.now)
  const [issues,setIssues]=useState<{line:number;advice:string}[]>()
  const [error,setError]=useState('')
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>{
    let live=true
    function refresh(){
      if(!pending.current&&!document.hidden) readUsage(true).then(value=>{
        if(live&&!pending.current) setUsage(value)
      }).catch(()=>{})
    }
    refresh()
    document.addEventListener('visibilitychange',refresh)
    const timer=setInterval(()=>setNow(Date.now()),15000)
    return ()=>{live=false;pending.current?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
  },[])
  useEffect(()=>{
    if(!usage) return
    const timer=setTimeout(()=>readUsage(true).then(setUsage).catch(()=>setUsage(undefined)),Math.max(1000,usage.reset-Date.now()+500))
    return ()=>clearTimeout(timer)
  },[usage?.reset])
  async function scan(report:Report,job:string){
    if(pending.current) return
    setIssues(undefined)
    const reason=unavailable(report)
    if(reason){setError(reason);return}
    const controller=new AbortController()
    pending.current=controller
    setBusy(true)
    setError('')
    try{
      const res=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json','X-Retouch-Account':session.user?.id??''},
        body:JSON.stringify({task:'scan',source:report.source,job}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(35000)])})
      const result=await res.json()
      if(result.reset) setUsage(result)
      if(!res.ok) return setError(result.error)
      if(!Array.isArray(result.issues)) throw Error()
      setIssues(result.issues)
    }catch{
      setError(controller.signal.aborted?'AI review canceled.':'Couldn’t complete the AI review.')
      void readUsage(true).then(setUsage).catch(()=>{})
    }finally{
      setBusy(false)
      pending.current=null
    }
  }
  const minutes=usage?Math.max(0,Math.ceil((usage.reset-now)/60000)):0
  function unavailable(report:Report){
    if(!report.source) return 'Add experience, skills or a summary to include AI feedback.'
    if(report.source.length>8000) return 'AI review supports up to 8,000 characters.'
    if(usage?.siteRemaining===0) return 'The shared daily AI limit has been reached.'
    if(usage?.remaining===0) return 'Your daily AI scan limit has been reached.'
    return ''
  }
  const allowance=usage?usage.personalRemaining+' of '+usage.limit+' AI scans left · '+usage.siteRemaining+'/50 shared requests left · Resets in '+Math.floor(minutes/60)+'h '+minutes%60+'m':
    '1 AI scan per guest network or 5 per account daily · 50 shared requests a day'
  return {busy,scan,cancel:()=>pending.current?.abort(),issues,error,allowance,unavailable}
}

export function ScanResults({report,review,fix}:{report:Report;review:ReturnType<typeof useScan>;fix:(finding:Finding)=>void}){
  const {issues,busy,error,cancel}=review
  if(busy) return <button onClick={cancel}>Cancel AI review</button>
  if(!issues) return <section role="status"><h2>Basic results</h2><p>{error} Your score and suggested edits are still available.</p></section>
  return <section>
    <h2>AI review</h2>
      {!issues.length && <p>No additional suggestions. Double-check your facts and dates.</p>}
      {issues.map(({line,advice},i)=>{
        const row=report.scanRows[line-1]
        return row && <div className="finding" key={i}>
          <div><strong>{row.section}</strong><blockquote>{row.text.split(' — ').slice(1).join(' — ')}</blockquote><p>{advice}</p></div>
          <button onClick={()=>fix({...row,advice})}>Fix now</button>
        </div>
      })}
  </section>
}
