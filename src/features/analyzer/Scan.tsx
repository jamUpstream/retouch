import {useEffect,useRef,useState} from 'react'
import type {analyze,Finding} from '../../domain/analysis'
import {session} from '../../storage/account'
import {readUsage,type Usage} from '../ai/Usage'

type Props={
  report:ReturnType<typeof analyze>;job:string;busy:boolean;setBusy:(busy:boolean)=>void
  fix:(finding:Finding)=>void
}
export function Scan({report,job,busy,setBusy,fix}:Props){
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
  async function scan(){
    if(pending.current) return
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
      if(!controller.signal.aborted) setError('Couldn’t complete the AI scan. Your basic results are still available.')
      void readUsage(true).then(setUsage).catch(()=>{})
    }finally{
      setBusy(false)
      pending.current=null
    }
  }
  const minutes=usage?Math.max(0,Math.ceil((usage.reset-now)/60000)):0
  const reason=!report.source?'Add some experience, skills or a summary before scanning.':
    report.source.length>8000?'AI scans support up to 8,000 characters. Basic checks cover the whole resume.':
    usage?.siteRemaining===0?'The shared daily AI limit has been reached.':usage?.remaining===0?'Your daily AI scan limit has been reached.':''
  return <section>
    <h2>AI review</h2>
    {issues?<>
      {!issues.length && <p>No additional suggestions. Double-check your facts and dates.</p>}
      {issues.map(({line,advice},i)=>{
        const row=report.scanRows[line-1]
        return row && <div className="finding" key={i}>
          <div><strong>{row.section}</strong><blockquote>{row.text.split(' — ').slice(1).join(' — ')}</blockquote><p>{advice}</p></div>
          <button onClick={()=>fix({...row,advice})}>Fix now</button>
        </div>
      })}
    </>:<>
      <p>Get line-by-line feedback on clarity, grammar and relevance. Your score stays based on the same basic checks.</p>
      <details><summary>Review text sent for analysis</summary><pre>{report.source}{job.trim()?'\n\nJob description\n'+job:''}</pre></details>
      <small>Run AI scan sends the text above to a third-party AI service. Remove sensitive details first. Each attempt uses one scan.</small>
      {busy?<div className="ai-working" role="status"><div role="progressbar" aria-label="Scanning resume"/>Reviewing your resume for suggested edits…</div>:
        <button disabled={!!reason} onClick={scan}>Run AI scan</button>}
      {busy && <button onClick={()=>pending.current?.abort()}>Cancel scan</button>}
      {(reason||error) && <p role="status">{reason||error}</p>}
    </>}
    <small>{usage?usage.personalRemaining+' of '+usage.limit+' scans left · '+usage.siteRemaining+'/50 shared requests left · Resets in '+Math.floor(minutes/60)+'h '+minutes%60+'m':
      '1 scan per guest network or 5 per account daily · 50 shared AI requests a day'}</small>
  </section>
}
