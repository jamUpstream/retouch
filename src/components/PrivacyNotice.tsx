import {useEffect,useRef,useState} from 'react'
import '../styles/privacy.css'

const key='retouch.privacyNotice'
const version='2026-12-14'

export function PolicyLinks(){
  return <>
    <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>
    <a href="/cookies" target="_blank" rel="noopener">Cookie Policy</a>
  </>
}

export function PrivacyNotice(){
  const dialog=useRef<HTMLDialogElement>(null)
  const [visible,setVisible]=useState(()=>{
    try{return localStorage.getItem(key)!==version}
    catch{return true}
  })
  useEffect(()=>{
    if(!visible) return
    dialog.current?.showModal()
    dialog.current?.querySelector('button')?.focus({preventScroll:true})
    function sync(e:StorageEvent){
      if(e.key===key && e.newValue===version) setVisible(false)
    }
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[visible])
  if(!visible) return null
  function dismiss(){
    try{localStorage.setItem(key,version)}catch{/* Browsing can continue without storage. */}
    setVisible(false)
  }
  return <dialog ref={dialog} className="privacy-notice" aria-labelledby="privacy-title" aria-describedby="privacy-summary" onClose={dismiss}>
    <div className="brand">Retouch<span>.</span></div>
    <h2 id="privacy-title">Cookies and your privacy</h2>
    <p id="privacy-summary">We use cookies only for sign-in. Guest resumes stay in this browser. Signing in moves them to your account.</p>
    <p>AI features send resume text to an external service. You can review it first.</p>
    <div className="policy-links"><PolicyLinks/></div>
    <button className="primary" onClick={()=>dialog.current?.close()}>Got it</button>
  </dialog>
}
