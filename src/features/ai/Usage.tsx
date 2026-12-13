import {useEffect,useState,useSyncExternalStore} from 'react'
import {session} from '../../storage/account'
import './usage.css'

export type Usage={limit:number;personalRemaining:number;siteRemaining:number;remaining:number;reset:number}
let snapshot:Usage|null|undefined
let revision=0
const listeners=new Set<()=>void>()
function subscribe(listener:()=>void){
  listeners.add(listener)
  return ()=>{listeners.delete(listener)}
}
function publish(data:Usage|null){
  revision++
  snapshot=data
  listeners.forEach(fn=>fn())
}
export function updateUsage(data:Usage){
  if(!Number.isFinite(data.siteRemaining)) return
  const {limit,personalRemaining,siteRemaining,remaining,reset}=data
  publish({limit,personalRemaining,siteRemaining,remaining,reset})
}
export async function readUsage(scan=false):Promise<Usage>{
  const res=await fetch('/api/ai/usage'+(scan?'?task=scan':''),{cache:'no-store',signal:AbortSignal.timeout(6000),
    headers:{'X-Retouch-Account':session.user?.id??''}})
  if(!res.ok) throw Error()
  return res.json()
}
export async function refreshUsage(){
  const id=++revision
  try{
    const result=await readUsage()
    if(id===revision) updateUsage(result)
  }catch{ if(id===revision) publish(null) }
}
export function useUsage(){
  const data=useSyncExternalStore(subscribe,()=>snapshot)
  useEffect(()=>{
    void refreshUsage()
    function visible(){if(!document.hidden) void refreshUsage()}
    document.addEventListener('visibilitychange',visible)
    return ()=>document.removeEventListener('visibilitychange',visible)
  },[])
  useEffect(()=>{
    if(!data) return
    const timer=setTimeout(refreshUsage,Math.max(1000,data.reset-Date.now()+500))
    return ()=>clearTimeout(timer)
  },[data?.reset])
  return data
}
function resetTime(data:Usage){
  return new Date(data.reset).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})
}
function reason(data:Usage){
  return data.siteRemaining===0?'Shared AI limit reached':data.personalRemaining===0?'Daily AI limit reached':''
}
export function UsageNote({data}:{data:Usage|null|undefined}){
  if(!data) return <small>{data===null?'AI usage unavailable':'Checking AI usage…'}</small>
  return <small className="ai-note">
    {reason(data) && <strong>{reason(data)}. Editing and exports still work.<br/></strong>}
    {data.personalRemaining}/{data.limit} left {session.user?'for you':'on this network'} · {data.siteRemaining}/50 left sitewide
    <br/>Resets at {resetTime(data)}
  </small>
}
export function EditorUsage(){
  const data=useUsage()
  if(!data) return null
  return <div className="ai-indicator" tabIndex={0} aria-describedby="usage-tip">
    <span aria-hidden="true">✦</span> {reason(data)||'AI · '+data.remaining+'/'+data.limit+' left'}
    <div role="tooltip" id="usage-tip"><UsageNote data={data}/></div>
  </div>
}
export function ProfileUsage(){
  const data=useUsage()
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    setNow(Date.now())
    const timer=setInterval(()=>setNow(Date.now()),30000)
    return ()=>clearInterval(timer)
  },[data?.reset])
  const minutes=data?Math.max(0,Math.ceil((data.reset-now)/60000)):0
  return <section className="ai-profile" aria-label="AI usage">
    <div><strong>Daily AI requests</strong>{data && <small>Resets in {Math.floor(minutes/60)}h {minutes%60}m</small>}</div>
    {data && <progress aria-label="Personal requests used" value={data.limit-data.personalRemaining} max={data.limit}/>}
    <UsageNote data={data}/>
  </section>
}
