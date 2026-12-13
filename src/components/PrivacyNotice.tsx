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
  const banner=useRef<HTMLElement>(null)
  const [visible,setVisible]=useState(()=>{
    try{return localStorage.getItem(key)!==version}
    catch{return true}
  })
  useEffect(()=>{
    const element=banner.current
    if(!visible || !element) return
    const root=document.documentElement
    const observer=new ResizeObserver(()=>{
      root.style.setProperty('--notice-space',Math.ceil(element.offsetHeight+parseFloat(getComputedStyle(element).bottom))+'px')
    })
    observer.observe(element)
    function sync(e:StorageEvent){
      if(e.key===key && e.newValue===version) setVisible(false)
    }
    window.addEventListener('storage',sync)
    function escape(e:KeyboardEvent){
      if(e.key==='Escape' && !e.defaultPrevented && !document.querySelector('dialog[open],:popover-open')) dismiss()
    }
    window.addEventListener('keydown',escape)
    return ()=>{
      observer.disconnect()
      root.style.removeProperty('--notice-space')
      window.removeEventListener('storage',sync)
      window.removeEventListener('keydown',escape)
    }
  },[visible])
  if(!visible) return null
  function dismiss(){
    try{localStorage.setItem(key,version)}catch{/* Browsing can continue without storage. */}
    setVisible(false)
  }
  return <section ref={banner} className="privacy-notice" aria-label="Cookies and your privacy">
    <p>We use sign-in cookies and save guest resumes in this browser.</p>
    <div className="policy-links"><PolicyLinks/></div>
    <button className="primary" onClick={dismiss}>Got it</button>
  </section>
}
