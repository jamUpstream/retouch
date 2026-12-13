import { useLayoutEffect, useRef, useState } from 'react'
import { TemplatePreview } from '../../components/TemplatePreview'
import { layouts, templates } from '../../domain/templates'

export function TemplateCarousel() {
  const track=useRef<HTMLDivElement>(null)
  const [first,setFirst]=useState(0)
  const [count,setCount]=useState(3)
  useLayoutEffect(()=>{
    const el=track.current!
    const cards=el.querySelectorAll('a')
    function measure(){
      const step=cards[1]!.offsetLeft-cards[0]!.offsetLeft
      if(!step) return
      const visible=Math.round((el.clientWidth-cards[0]!.offsetWidth)/step)+1
      setCount(visible)
      setFirst(Math.max(0,Math.min(templates.length-visible,Math.round(el.scrollLeft/step))))
    }
    const observer=new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(cards[0]!)
    el.addEventListener('scroll',measure)
    measure()
    return ()=>{
      observer.disconnect()
      el.removeEventListener('scroll',measure)
    }
  },[])
  function move(direction:number){
    const el=track.current!
    const card=el.querySelectorAll('a')[first+direction]
    if(card) el.scrollTo({left:card.offsetLeft})
  }
  const last=first+count
  return <section id="templates" aria-labelledby="layouts-title" aria-roledescription="carousel">
    <div className="gallery-header">
      <div>
        <h2 id="layouts-title">Choose your resume layout</h2>
        <p>Every template uses one reading column and keeps contact details in the main text.</p>
      </div>
      <div className="gallery-controls">
        <span aria-live="polite" aria-atomic="true">{first+1}{count>1?'–'+last:''} of {templates.length}</span>
        {[-1,1].map(direction=><button key={direction} type="button" aria-controls="layout-options"
          aria-label={direction<0?'Previous layout':'Next layout'}
          disabled={direction<0?first===0:last>=templates.length} onClick={()=>move(direction)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={direction<0?'M20 12H4m7-7-7 7 7 7':'M4 12h16m-7-7 7 7-7 7'}/>
          </svg>
        </button>)}
      </div>
    </div>
    <div className="gallery" id="layout-options" ref={track} onKeyDown={e=>{
      if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return
      e.preventDefault()
      const cards=Array.from(e.currentTarget.querySelectorAll('a'))
      const index=cards.indexOf(e.target as HTMLAnchorElement)
      const next=cards[index+(e.key==='ArrowLeft'?-1:1)]
      next?.focus({preventScroll:true})
      next?.scrollIntoView({block:'nearest',inline:'nearest'})
    }}>
      {templates.map(name=>
        <a key={name} aria-label={name} href={'/start?template=' + name}>
          <TemplatePreview template={name}/>{name}<small>{layouts[name].description}</small>
        </a>
      )}
    </div>
  </section>
}
