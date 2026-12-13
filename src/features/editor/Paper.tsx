import { paperDimensions } from '../../domain/paper'
import { useConfirm } from '../../components/ConfirmAction'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { deleteLine, getEntry, moveNode, toggleResumeJustify, updateText, type Change } from '../../domain/editor'
import { choices,LineTools } from './LineTools'
import { Pages } from './Pages'
import { ContactRows } from './ContactRows'
import { alignment,appearance,rail,headingTint } from '../../layout/content'
import { photoSize,photoSpace,type Row } from '../../layout/pages'
import { contactNames,type Line, type Resume } from '../../domain/resume'
import { layouts,templates } from '../../domain/templates'
import { SortableList } from './SortableList'
import { preferences, reduceMotion } from '../../storage/preferences'
import { toast } from '../../components/Toast'
import { TrashIcon } from '../../components/TrashIcon'

type Removal={id:string;name:string;kind:'line'|'section'}
const PaperDocument=createContext<{doc:Resume;remove:(item:Removal)=>void}|null>(null)
const clampZoom=(value:number)=>Math.max(50,Math.min(200,value))
type Props = {photo?:React.ReactNode;paged:boolean;setPaged:(v:boolean)=>void;pages?:Row[][];doc:Resume;change:Change;select:(id:string)=>void}

function PageText({name,format,id,value,change,heading=false}: {
  name:string;format?:Line['format'];id:string;value:string;change:Change;heading?:boolean
}) {
  const {doc,remove}=useContext(PaperDocument)!
  const face=appearance(doc.style,name,format,doc.template)
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(()=>{
    const el = ref.current!
    function size() {
      if (!el.clientWidth) return
      el.style.height='auto'
      el.style.height=el.scrollHeight+2+'px'
    }
    if (CSS.supports('field-sizing','content')) return
    size()
    const observer = new ResizeObserver(()=>{ if (el.scrollHeight>el.clientHeight) size() })
    observer.observe(el)
    return ()=>observer.disconnect()
  },[value,face.key,face.height])
  const field=<textarea ref={ref} data-node={id} style={{fontFamily:'"'+face.key+'", sans-serif',fontSize:face.size,
    textAlign:alignment(doc,name,format),
    fontWeight:400,fontStyle:'normal',lineHeight:face.height+'px',color:face.color,textDecoration:face.underline?'underline':'none'}} rows={1} aria-label={name} placeholder={name} data-field={name}
    inputMode={name==='Phone number'?'tel':name==='Email'?'email':name==='LinkedIn'||name==='Website'?'url':undefined}
    maxLength={heading?120:20000} value={value} onChange={e=>{
      const text=e.target.value
      change(d=>updateText(d,id,text),id)
    }}/>
  return heading?field:<div className="preview-line">
    {field}
    <button type="button" className="line-delete" aria-haspopup="dialog"
      aria-label={'Delete '+name+' line'} title={'Delete '+name+' line'}
      onClick={()=>remove({id,name,kind:'line'})}><TrashIcon/></button>
  </div>
}

export function Paper({doc,change,select,paged,setPaged,pages,photo}:Props) {
  const layout=layouts[doc.template]
  const size=paperDimensions[doc.style.paperSize]
  const [editing,setEditing]=useState('')
  const confirm=useConfirm()
  const [all,setAll]=useState(false)
  const visible=doc.sections.filter(s=>s.visible)
  function remove(target:Removal) {
    confirm({
      title:'Delete '+target.name+'?',
      description:target.kind==='line'?'Only this line will be removed. You can undo this change.':
        'This removes the whole section, including hidden entries. You can undo this change.',
      action:'Delete '+target.kind,
      onConfirm:()=>confirmDelete(target)
    })
  }
  function confirmDelete(target:Removal){
    setEditing('')
    if(target.kind==='line'){
      change(d=>deleteLine(d,target.id))
      paper.current?.focus({preventScroll:true})
      toast('success','Line deleted. Use Undo to restore it.')
      return
    }
    const index=visible.findIndex(s=>s.id===target.id)
    const next=visible[index+1] ?? visible[index-1]
    change(d=>{d.sections=d.sections.filter(s=>s.id!==target.id)})
    select(next?.id ?? '')
    toast('success','Section deleted. Use Undo to restore it.')
    requestAnimationFrame(()=>{
      const sections=paper.current?.querySelectorAll<HTMLButtonElement>('.section-delete')
      const focus=sections?.[index] ?? sections?.[index-1] ?? paper.current
      focus?.focus()
    })
  }
  const current=!paged && editing && choices(doc).find(l=>l.id===editing)
  const [zoom,setZoom] = useState(()=>preferences().zoom)
  const currentZoom=useRef(zoom)
  const [fit,setFit] = useState(1)
  const canvas = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    function selectResume(e:KeyboardEvent){
      const el=paper.current
      if(!el || paged || e.defaultPrevented || e.isComposing || e.altKey || e.shiftKey ||
        !(e.ctrlKey || e.metaKey) || e.key.toLowerCase()!=='a' || document.querySelector('dialog[open],:popover-open')) return
      if(e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input,textarea,select'))) return
      if(!el.getClientRects().length || !el.querySelector('textarea')) return
      e.preventDefault()
      window.getSelection()?.removeAllRanges()
      el.focus({preventScroll:true})
      setEditing('')
      setAll(true)
    }
    window.addEventListener('keydown',selectResume)
    return ()=>window.removeEventListener('keydown',selectResume)
  },[paged])
  const scale = fit * zoom / 100
  const previous = useRef({scale,fit})
  const animation = useRef<Animation | null>(null)
  const anchor=useRef<{x:number;y:number;left:number;top:number;pinch?:boolean}|null>(null)
  useLayoutEffect(()=>{
    const viewport=canvas.current!
    const editor=viewport.closest<HTMLElement>('.editor')!
    let remainder=0
    let lastWheel=0
    let pinch:{distance:number;zoom:number;left:number;top:number}|undefined
    function touch(e:TouchEvent) {
      const a=e.touches[0], b=e.touches[1]
      if(e.touches.length!==2 || !a || !b){
        pinch=undefined
        return
      }
      if(!pinch && ![a,b].every(t=>t.target instanceof Node && viewport.contains(t.target))) return
      if(e.cancelable) e.preventDefault()
      const distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
      const x=(a.clientX+b.clientX)/2, y=(a.clientY+b.clientY)/2
      if(!pinch) {
        if(!distance) return
        animation.current?.cancel()
        const rect=paper.current!.getBoundingClientRect()
        pinch={distance,zoom:currentZoom.current,left:(x-rect.left)/rect.width,top:(y-rect.top)/rect.height}
        return
      }
      const next=clampZoom(Math.round(pinch.zoom*distance/pinch.distance))
      if(next===currentZoom.current) return
      anchor.current={x,y,left:pinch.left,top:pinch.top,pinch:true}
      currentZoom.current=next
      setZoom(next)
    }
    function endPinch(){pinch=undefined}
    function wheel(e:WheelEvent) {
      if(!(e.ctrlKey||e.metaKey) || !viewport.clientWidth || (e.target as Element).closest('dialog')) return
      e.preventDefault()
      if(!e.deltaY) return
      // Normalize wheel notches and accumulate smaller trackpad movements.
      if(e.timeStamp-lastWheel>180 || remainder*e.deltaY<0) remainder=0
      lastWheel=e.timeStamp
      remainder+=e.deltaMode===0 ? e.deltaY : Math.sign(e.deltaY)*100
      const steps=Math.trunc(remainder/10)
      if(!steps) return
      remainder-=steps*10
      const next=clampZoom(currentZoom.current-steps)
      if(next===currentZoom.current) return
      currentZoom.current=next
      const box=viewport.getBoundingClientRect()
      const over=viewport.contains(e.target as Node)
      const x=over?e.clientX:box.left+box.width/2
      const y=over?e.clientY:box.top+box.height/2
      const rect=paper.current!.getBoundingClientRect()
      anchor.current={x,y,left:(x-rect.left)/rect.width,top:(y-rect.top)/rect.height}
      setZoom(next)
    }
    editor.addEventListener('wheel',wheel,{passive:false})
    viewport.addEventListener('touchstart',touch,{passive:false})
    viewport.addEventListener('touchmove',touch,{passive:false})
    viewport.addEventListener('touchend',endPinch)
    viewport.addEventListener('touchcancel',endPinch)
    return ()=>{
      editor.removeEventListener('wheel',wheel)
      viewport.removeEventListener('touchstart',touch)
      viewport.removeEventListener('touchmove',touch)
      viewport.removeEventListener('touchend',endPinch)
      viewport.removeEventListener('touchcancel',endPinch)
    }
  },[])
  useLayoutEffect(()=>{
    currentZoom.current=zoom
    const el = paper.current!
    const {scale:from,fit:lastFit}=previous.current
    previous.current={scale,fit}
    const running = animation.current
    const residual = running?.playState==='running' ? new DOMMatrix(getComputedStyle(el).transform).a : 1
    running?.cancel()
    const point=anchor.current
    anchor.current=null
    if(point && from!==scale) {
      const rect=el.getBoundingClientRect()
      canvas.current!.scrollBy(rect.left+rect.width*point.left-point.x,rect.top+rect.height*point.top-point.y)
    }
    // Gestures and viewport resizing already supply their own intermediate frames.
    if (point?.pinch || fit!==lastFit || from===scale || !canvas.current?.clientWidth || reduceMotion()) return
    const transformOrigin=point ? point.left*100+'% '+point.top*100+'%' : 'top center'
    animation.current = el.animate([
      {transform:'scale('+(from*residual/scale)+')',transformOrigin},
      {transform:'scale(1)',transformOrigin}
    ],{duration:190,easing:'cubic-bezier(.2,.8,.2,1)'})
  },[scale,zoom,fit])
  useLayoutEffect(()=>{
    const observer = new ResizeObserver(([entry])=>{
      if (!entry?.contentRect.width) return
      const width=entry.contentRect.width
      // Expand the display on wide canvases without changing page coordinates.
      const next = Math.min(width/size.width, Math.max(1,Math.min(1.3,width/1050)))
      setFit(next)
    })
    observer.observe(canvas.current!)
    return ()=>observer.disconnect()
  },[size.width])
  return <main className="canvas" aria-label="Resume preview"
    onFocus={e=>{
      if(e.target===paper.current) setEditing('')
      else if(e.target.dataset.node) setEditing(e.target.dataset.node)
    }}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setEditing('')}}>
    <div className="paper-controls">
      <div className="page-tools">
        <select aria-label="Template" value={doc.template} onChange={e=>{
          const template=e.target.value as Resume['template']
          change(d=>{d.template=template})
        }}>{templates.map(name=><option key={name}>{name}</option>)}</select>
        <button aria-pressed={paged} onClick={()=>{setEditing('');setPaged(!paged)}}>{paged?'Edit text':'Pages'}</button>
        <button aria-label="Zoom out" disabled={zoom<=50} onClick={()=>setZoom(n=>clampZoom(n-10))}>−</button>
        <button title="Fit page width · Pinch or Ctrl or Cmd + scroll to zoom" onClick={()=>setZoom(100)}>{zoom}%</button>
        <button aria-label="Zoom in" disabled={zoom>=200} onClick={()=>setZoom(n=>clampZoom(n+10))}>+</button>
      </div>
      {current && <LineTools {...{doc,change,current}}/>}
    </div>
    <div className="page-scroll" ref={canvas}>
      <div ref={paper} tabIndex={-1} className={paged?'pages':'document '+doc.template}
        data-selected={all} onBlur={()=>setAll(false)} onPointerDown={()=>setAll(false)}
        onKeyDown={e=>{
          if(!all || e.target!==e.currentTarget) return
          if(e.key==='Escape') setAll(false)
          if((e.ctrlKey||e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase()==='j'){
            e.preventDefault()
            if(!e.repeat) change(toggleResumeJustify)
          }
        }} style={{zoom:scale,['--line-action-scale' as string]:Math.min(2.4,Math.max(.8,1/scale)),
        width:size.width,minHeight:paged?undefined:size.height,padding:paged?0:doc.style.margin,
        ['--section-space' as string]:layout.sectionGap+'px',['--entry-space' as string]:layout.entryGap+'px',
        ['--heading-space' as string]:layout.headingGap+'px',['--heading-rule' as string]:layout.rule?doc.style.accent:'transparent',
        ['--heading-fill' as string]:layout.band?headingTint(doc.style.accent):'transparent',
        backgroundImage:!paged && layout.rail?'linear-gradient(90deg,'+doc.style.accent+' '+rail+'px,white '+rail+'px)':undefined}}>
        {(!paged || (doc.photo && pages?.length)) ? photo : null}
        {paged?<Pages paperSize={doc.style.paperSize} scale={scale} pages={pages} sidebar={layout.rail?doc.style.accent:undefined} edit={id=>{
          setPaged(false)
          requestAnimationFrame(()=>paper.current?.querySelector<HTMLTextAreaElement>('[data-node="'+id+'"]')?.focus())
        }}/>:<PaperDocument.Provider value={{doc,remove}}>
        {!visible.length && <p>Show or add a section in Blocks to begin.</p>}
        <SortableList items={visible} label={s=>s.heading||s.type}
          move={(a,b)=>change(d=>moveNode(d.sections,a,b))}>
          {(s,index,grip)=><section onFocus={()=>select(s.id)} className={s.type==='Personal info'?'identity':''}
            style={photo && !index?{paddingRight:photoSpace,minHeight:photoSize}:undefined}>
            {s.pageBreak && <small className="break-mark">Page break</small>}
            {grip}
            <button type="button" className="section-delete" aria-haspopup="dialog"
              aria-label={'Delete '+(s.heading.trim()||s.type)+' section'} title="Delete section"
              style={{width:Math.min(doc.style.margin,44/scale),fontSize:Math.min(doc.style.margin*.65,18/scale)}}
              onClick={()=>remove({id:s.id,name:s.heading.trim()||s.type,kind:'section'})}>
              <TrashIcon/>
            </button>
            {s.type!=='Personal info' && <PageText format={s.format} heading name="Section heading" value={s.heading} id={s.id} change={change}/>}
            {s.entries.filter(e=>e.visible).map(e=><div className="page-entry" key={e.id}>
              {e.lines.filter(l=>l.visible && !contactNames.includes(l.name)).map(l=><PageText format={l.format} key={l.id} name={l.name} value={l.text} id={l.id} change={change}/>)}
              {s.type==='Personal info' && <ContactRows doc={doc} sectionId={s.id} entry={e} change={change}>
                {l=><PageText format={l.format} name={l.name} value={l.text} id={l.id} change={change}/>}
              </ContactRows>}
              <SortableList items={e.bullets.filter(l=>l.visible)} label={(_,i)=>'bullet '+(i+1)}
                move={(a,b)=>change(d=>moveNode(getEntry(d,s.id,e.id).bullets,a,b))}>
                {(line,i,handle)=><div className="page-bullet">{handle}<span>•</span>
                  <PageText format={line.format} name={'Bullet '+(i+1)} id={line.id} value={line.text} change={change}/>
                </div>}
              </SortableList>
            </div>)}
          </section>}
        </SortableList>
        </PaperDocument.Provider>}
      </div>
    </div>
  </main>
}
