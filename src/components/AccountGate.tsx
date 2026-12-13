import { useEffect,useState,type ReactNode } from 'react'
import { authResult,initialize,migrationError,session } from '../storage/account'
import { Skeleton } from './Skeleton'
import { toast } from './Toast'

export function AccountGate({children}:{children:ReactNode}){
  const [ready,setReady]=useState(false)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let live=true
    initialize().then(()=>{
      if(!live) return
      if(session.user && new URLSearchParams(location.search).get('intent')==='signin'){
        location.replace('/resumes')
        return
      }
      if(authResult){
        history.replaceState(null,'',location.pathname)
        if(authResult==='failed'||!session.user) toast('error','Sign-in was canceled or failed. You can try again or continue as a guest.')
        else if(!migrationError) toast('success','Signed in to Retouch.')
      }
      if(migrationError) toast('error',migrationError)
      setReady(true)
    },()=>{if(live)setFailed(true)})
    function restore(event:PageTransitionEvent){if(event.persisted) location.reload()}
    window.addEventListener('pageshow',restore)
    return ()=>{live=false;window.removeEventListener('pageshow',restore)}
  },[])
  if(failed) return <main className="page-error"><p>Could not verify your account.</p><button onClick={()=>location.reload()}>Retry</button></main>
  return ready?children:<Skeleton/>
}
