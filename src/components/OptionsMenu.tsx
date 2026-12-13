import { useId, useRef, type ReactNode } from 'react'

export function OptionsMenu({label,children}:{label:string;children:ReactNode}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const openAtPress = useRef(false)

  function open(last = false, keyboard = true) {
    const button = trigger.current!
    const popup = menu.current!
    const rect = button.getBoundingClientRect()
    popup.showPopover()
    const above = rect.bottom + 6 + popup.offsetHeight > innerHeight - 8 && rect.top > innerHeight - rect.bottom
    popup.style.top = Math.max(8, Math.min(innerHeight - popup.offsetHeight - 8,
      above ? rect.top - popup.offsetHeight - 6 : rect.bottom + 6)) + 'px'
    popup.style.left = Math.max(8,Math.min(innerWidth - popup.offsetWidth - 8,rect.right - popup.offsetWidth)) + 'px'
    popup.style.transformOrigin = above ? 'bottom right' : 'top right'
    if (keyboard) {
      const items = popup.querySelectorAll('button')
      items[last ? items.length - 1 : 0]?.focus({preventScroll:true})
    } else popup.focus({preventScroll:true})
  }

  function close() {
    menu.current?.hidePopover()
    trigger.current?.focus({preventScroll:true})
  }

  return <>
    <button type="button" className="options-trigger" ref={trigger} aria-label={label} aria-controls={id} popoverTarget={id}
      aria-expanded="false"
      onPointerDown={()=>{
        // Native light dismissal can hide the popup between pointerdown and click.
        openAtPress.current = menu.current?.matches(':popover-open') ?? false
      }}
      onPointerCancel={()=>{openAtPress.current=false}}
      onClick={e=>{
        e.preventDefault()
        const dismiss = (e.detail > 0 && openAtPress.current) || menu.current?.matches(':popover-open')
        openAtPress.current = false
        if (dismiss) close()
        else open(false,e.detail===0)
      }}
      onKeyDown={e=>{
        if (e.key==='ArrowDown' || e.key==='ArrowUp') {
          e.preventDefault()
          open(e.key==='ArrowUp')
        }
      }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
        <circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/>
      </svg>
    </button>
    <div id={id} ref={menu} popover="auto" role="group" tabIndex={-1} aria-label={label} className="options-popup"
      onBeforeToggle={e=>trigger.current?.setAttribute('aria-expanded',String(e.newState==='open'))}
      onToggle={e=>{
        const popup=e.currentTarget
        if (e.newState!=='open') return
        const controller = new AbortController()
        const dismiss = (event:Event)=>{
          if (!(event.target instanceof Node) || !popup.contains(event.target)) popup.hidePopover()
        }
        popup.addEventListener('beforetoggle',()=>controller.abort(),{once:true})
        window.addEventListener('resize',dismiss,{signal:controller.signal})
        window.addEventListener('scroll',dismiss,{capture:true,signal:controller.signal})
      }}
      onBlur={e=>{
        if (e.relatedTarget && e.relatedTarget!==trigger.current && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.hidePopover()
      }}
      onClickCapture={e=>{if ((e.target as Element).closest('button')) close()}}
      onKeyDown={e=>{
        if (e.key==='Escape') { e.preventDefault(); close(); return }
        const items = Array.from(e.currentTarget.querySelectorAll('button'))
        const index = items.indexOf(document.activeElement as HTMLButtonElement)
        const to = {ArrowDown:index+1,ArrowUp:index<0?items.length-1:index-1,Home:0,End:items.length-1}[e.key]
        if (to===undefined) return
        e.preventDefault()
        items[(to+items.length)%items.length]?.focus()
      }}>{children}</div>
  </>
}
