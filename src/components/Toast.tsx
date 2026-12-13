import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import './toast.css'

type Kind = 'success' | 'error' | 'info'
type Notice = { kind: Kind; text: string; dialog: HTMLDialogElement | null; id: number }
let sequence = 0

export function toast(kind: Kind, text: string) {
  const dialog = document.querySelector<HTMLDialogElement>('dialog:modal')
  window.dispatchEvent(new CustomEvent<Notice>('retouch-toast', {
    detail: {kind, text, dialog, id: ++sequence}
  }))
}

export function ToastHost() {
  const [notice,show] = useState<Notice>()
  useEffect(()=>{
    function receive(event: Event) { show((event as CustomEvent<Notice>).detail) }
    window.addEventListener('retouch-toast',receive)
    return ()=>window.removeEventListener('retouch-toast',receive)
  },[])
  if (!notice) return null
  // Native modals make the rest of the document inert, including live regions.
  return createPortal(<Toast key={notice.id} notice={notice} dismiss={()=>show(undefined)}/>,
    notice.dialog ?? document.body)
}

function Toast({notice,dismiss}:{notice:Notice; dismiss:()=>void}) {
  const {kind,text,dialog}=notice
  const [hover,setHover]=useState(false)
  const [focused,setFocused]=useState(false)
  useEffect(()=>{
    dialog?.addEventListener('close',dismiss)
    return ()=>dialog?.removeEventListener('close',dismiss)
  },[dialog,dismiss])
  useEffect(()=>{
    if (hover || focused) return
    const timer=window.setTimeout(dismiss,kind==='error'?8000:kind==='info'?5500:3200)
    return ()=>window.clearTimeout(timer)
  },[kind,hover,focused,dismiss])
  return <section className="toast" data-kind={kind}
    onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5"/>
      <path d={kind==='success'?'m7.5 12 3 3 6-6':kind==='error'?'M12 7v6m0 4v-.2':'M12 11v5m0-9v.2'}/>
    </svg>
    <span role={kind==='error'?'alert':'status'} aria-atomic="true">{text}</span>
    <button type="button" aria-label="Dismiss notification" onClick={dismiss}>
      <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="m3 3 10 10M13 3 3 13"/>
      </svg>
    </button>
  </section>
}
