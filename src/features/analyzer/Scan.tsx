import {useEffect,useRef,useState,type Ref} from 'react'
import type {analyze} from '../../domain/analysis'
import {session} from '../../storage/account'
import {readUsage,type Usage} from '../ai/Usage'

type Report=ReturnType<typeof analyze>

export function ScanProgress({report,job,cancel,heading,state}:{
  report:Report;job:string;cancel:()=>void;heading:Ref<HTMLHeadingElement>;state:'local'|'ready'|'waiting'
}){
  const [index,setIndex]=useState(0)
  const sections=new Set(report.scanRows.map(row=>row.section))
  // These describe the review topics. The API returns one result, not progress events.
  const topics=[
    sections.has('Summary') && 'Checking your summary…',
    sections.has('Experience') && 'Reviewing your work experience…',
    sections.has('Projects') && 'Reading your project descriptions…',
    sections.has('Skills') && 'Checking your skills…',
    job.trim() && 'Comparing your resume with the job description…',
    'Checking for clear, specific wording…',
    'Looking for ways to strengthen your resume…',
    'Still waiting for the AI review to finish…'
  ].filter(Boolean)
  useEffect(()=>{
    if(index>=topics.length-1) return
    const timer=setTimeout(()=>setIndex(i=>i+1),2400)
    return ()=>clearTimeout(timer)
  },[index,topics.length])
  return <section className="scan-progress">
    <div className="scan-art" aria-hidden="true">
      <svg viewBox="0 0 112 138" fill="none">
        <rect x="1" y="1" width="110" height="136" rx="9" fill="var(--bg)" stroke="var(--line)" strokeWidth="2"/>
        <path d="M19 23h44M19 57h29M19 98h29" stroke="var(--violet)" strokeWidth="5" strokeLinecap="round"/>
        <path d="M19 34h63M19 69h74M19 79h55M19 110h74M19 120h48" stroke="var(--muted)" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round"/>
      </svg>
    </div>
    <h1 ref={heading} tabIndex={-1}>Scanning your resume</h1>
    <div className="scan-track" role="progressbar" aria-label="Scanning resume"/>
    <p role="status" aria-atomic="true"><span key={index}>{topics[index]}</span></p>
    <small>{state==='local'?'Preparing your score and basic checks on this device.':
      state==='ready'?'Preparing your score and suggestions.':'Your score and suggestions will appear together when the AI review finishes.'}</small>
    <button onClick={cancel}>{state==='local'?'Show basic results':state==='ready'?'Show results':'Cancel AI review'}</button>
  </section>
}
export function useScan(){
  const [busy,setBusy]=useState(false)
  const [usage,setUsage]=useState<Usage>()
  const [now,setNow]=useState(Date.now)
  const [issues,setIssues]=useState<{line:number;advice:string;proposal?:string}[]>()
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
    const controller=new AbortController()
    const started=performance.now()
    pending.current=controller
    setBusy(true)
    setError('')
    try{
      if(reason){setError(reason);return}
      const res=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json','X-Retouch-Account':session.user?.id??''},
        body:JSON.stringify({task:'scan',source:report.source,job}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(45000)])})
      const result=await res.json()
      if(result.reset) setUsage(result)
      if(!res.ok) return setError(result.error||'Couldn’t complete the AI review.')
      if(!Array.isArray(result.issues)) throw Error()
      setIssues(result.issues)
    }catch(error){
      setError(controller.signal.aborted?'AI review canceled.':
        error instanceof Error && error.name==='TimeoutError'?'The AI review timed out.':
        error instanceof SyntaxError?'The review service sent an unreadable response.':
        'Couldn’t complete the AI review. Check your connection or try again later.')
      void readUsage(true).then(setUsage).catch(()=>{})
    }finally{
      // Count time spent waiting for AI toward the minimum, including failed requests.
      const remaining=3200-(performance.now()-started)
      if(remaining>0&&!controller.signal.aborted){
        await new Promise<void>(resolve=>{
          const timer=setTimeout(resolve,remaining)
          controller.signal.addEventListener('abort',()=>{clearTimeout(timer);resolve()},{once:true})
        })
      }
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
