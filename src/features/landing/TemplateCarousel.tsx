import { useLayoutEffect, useRef, useState } from 'react'
import { TemplatePreview } from '../../components/TemplatePreview'
import { layouts, templates } from '../../domain/templates'

export function TemplateCarousel() {
  const track=useRef<HTMLDivElement>(null)
  const [first,setFirst]=useState(0)
  useLayoutEffect(()=>{
    const el=track.current!
    function measure(){
      const step=el.querySelectorAll('a')[1]!.offsetLeft
      if(step) setFirst(Math.max(0,Math.min(templates.length-1,Math.round(el.scrollLeft/step))))
    }
    const observer=new ResizeObserver(measure)
    observer.observe(el)
    el.addEventListener('scroll',measure)
    return ()=>{
      observer.disconnect()
      el.removeEventListener('scroll',measure)
    }
  },[])
  function show(index:number){
    const el=track.current!
    const card=el.querySelectorAll('a')[index]
    if(card) el.scrollTo({left:card.offsetLeft})
  }
  return <section id="templates" aria-labelledby="layouts-title" aria-roledescription="carousel">
    <div className="gallery-header">
      <div>
        <h2 id="layouts-title">Choose your resume layout</h2>
        <p>Every template uses one reading column and keeps contact details in the main text.</p>
      </div>
      <div className="layout-picker">
        {templates.map((name,i)=><button key={name} aria-pressed={first===i} onClick={()=>show(i)}>{name}</button>)}
      </div>
      <div className="gallery-controls">
        <span aria-live="polite" aria-atomic="true">{first+1} of {templates.length}</span>
        {[-1,1].map(direction=><button key={direction} type="button" aria-controls="layout-options"
          aria-label={direction<0?'Previous layout':'Next layout'}
          disabled={direction<0?first===0:first===templates.length-1} onClick={()=>show(first+direction)}>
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
          <TemplatePreview template={name}/><span>Use {name} →</span><small>{layouts[name].description}</small>
        </a>
      )}
    </div>
  </section>
}
