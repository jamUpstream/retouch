import type { KeyboardEvent } from 'react'
import { useConfirm,type Confirm } from '../../components/ConfirmAction'
import type { Change } from '../../domain/editor'
import { lineRows, type Resume } from '../../domain/resume'
import { alignment, appearance, lines } from '../../layout/content'

export function choices(doc:Resume) {
  return lines(doc).flatMap(s=>[...(s.label?[s.label]:[]),...s.entries.flat()])
}

type Target = ReturnType<typeof choices>[number]
type Action = 'bold'|'italic'|'underline'|'center'|'justify'|'smaller'|'larger'|'reset'
type Props = {doc:Resume;change:Change;current:Target}

function apply({doc,change,current}:Props,action:Action,confirm:Confirm) {
  const face=appearance(doc.style,current.name,current.format,doc.template)
  const size=face.size+(action==='larger'?1:-1)
  if((action==='larger'||action==='smaller') && (size<8||size>72)) return
  if(action==='reset' && !Object.keys(current.format??{}).length) return
  const patch=action==='reset'?{}:action==='larger'||action==='smaller'?{size}:
    action==='center'?{center:alignment(doc,current.name,current.format)!=='center',justify:false}:
    {[action]:!face[action]}
  const commit=()=>change(d=>{
    for(const s of d.sections) {
      const row=s.id===current.id?[s]:s.entries.flatMap(e=>lineRows([...e.lines,...e.bullets])).find(r=>r.some(l=>l.id===current.id))
      if(row) {
        for(const target of row) target.format=action==='reset'?{}:{...target.format,...patch}
        return
      }
    }
  })
  if(action==='reset') confirm({
    title:'Reset line formatting?',
    description:'This restores the template formatting for the entire selected line. Your text stays the same.',
    action:'Reset line',onConfirm:commit
  })
  else commit()
}

export function formatShortcut(e:KeyboardEvent,doc:Resume,change:Change,confirm:Confirm) {
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.nativeEvent.isComposing||e.defaultPrevented) return
  const id=(e.target as HTMLElement).dataset.node
  if(!id) return
  const key=e.key.toLowerCase()
  const action=e.shiftKey
    ? key==='>'||e.code==='Period'?'larger':key==='<'||e.code==='Comma'?'smaller':undefined
    : key==='b'?'bold':key==='i'?'italic':key==='u'?'underline':key==='e'?'center':key==='j'?'justify':key==='\\'?'reset':undefined
  if(!action) return
  const current=choices(doc).find(l=>l.id===id)
  if(!current) return
  e.preventDefault()
  if(!e.repeat||action==='larger'||action==='smaller') apply({doc,change,current},action,confirm)
}

export function LineTools(props:Props) {
  const confirm=useConfirm()
  const {doc,current}=props
  const face=appearance(doc.style,current.name,current.format,doc.template)
  const mod=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl+'
  const button=(action:Action,label:string,key:string,icon:React.ReactNode,disabled=false)=>
    <button key={action} type="button" aria-label={label} title={label+' · '+mod+key}
      aria-pressed={action==='center'?alignment(doc,current.name,current.format)==='center':
        action==='bold'||action==='italic'||action==='underline'||action==='justify'?face[action]:undefined}
      aria-haspopup={action==='reset'?'dialog':undefined}
      disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>apply(props,action,confirm)}>{icon}</button>
  return <div className="line-tools" role="group" aria-label="Format whole line">
    {button('bold','bold','B','B')}
    {button('italic','italic','I','I')}
    {button('underline','underline','U','U')}
    {button('center','Center','E',<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M2 4h16M5 8h10M2 12h16M5 16h10"/>
    </svg>)}
    {button('justify','Justify','J',<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M2 4h16M2 8h16M2 12h16M2 16h16"/>
    </svg>)}
    {button('smaller','Decrease line size','Shift+,','−',face.size<=8)}
    <span>{face.size}</span>
    {button('larger','Increase line size','Shift+.','+',face.size>=72)}
    {button('reset','Reset line','\\',<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M5 5h14m-7 0v14m-3 0h5m3-4 5 5m0-5-5 5"/>
    </svg>)}
  </div>
}

