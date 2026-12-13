import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { getEntry, joinContacts, type Change } from '../../domain/editor'
import { contactNames, lineRows, type Entry, type Line, type Resume } from '../../domain/resume'
import { alignment } from '../../layout/content'

type Props={
  doc:Resume; sectionId:string; entry:Entry; change:Change
  children:(line:Line)=>ReactNode
}

function ContactRow({row,doc,sectionId,entry,change,children}:Props & {row:Line[]}) {
  const visible=row.filter(l=>l.visible)
  const first=visible[0]!
  const id=row[0]!.id
  const drag=useDraggable({id})
  const drop=useDroppable({id})
  const label=visible.map(l=>l.name).join(' and ')
  const centered=alignment(doc,first.name,first.format)==='center'
  return <div ref={drop.setNodeRef} className="contact-row" data-joined={visible.length>1}
    data-target={drop.isOver && !drag.isDragging} data-dragging={drag.isDragging}
    style={{justifyContent:centered?'center':'flex-start'}}>
    <button ref={drag.setNodeRef} {...drag.attributes} {...drag.listeners} type="button"
      aria-label={'Move '+label} title="Drag onto another contact to join them. Or press Space, use arrows and press Space again."
      className="contact-grip">⠿</button>
    {visible.map((line,i)=><div className="contact-field" key={line.id}>
      {i>0 && <button type="button" className="contact-split" aria-label={'Start new row at '+line.name}
        title="Start a new row here" onClick={()=>change(d=>{
          const field=getEntry(d,sectionId,entry.id).lines.find(l=>l.id===line.id)!
          delete field.joinPrevious
        })}>|</button>}
      {children(line)}
    </div>)}
  </div>
}

export function ContactRows(props:Props) {
  const {entry,sectionId,change}=props
  const [moving,setMoving]=useState('')
  const rows=lineRows(entry.lines.filter(l=>contactNames.includes(l.name)))
  const sensors=useSensors(useSensor(PointerSensor),
    useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}))
  const source=rows.find(r=>r[0]!.id===moving)
  return <div className="contact-grid">
    <DndContext sensors={sensors} collisionDetection={args=>args.pointerCoordinates?pointerWithin(args):closestCenter(args)}
      onDragStart={({active})=>setMoving(String(active.id))} onDragCancel={()=>setMoving('')}
      onDragEnd={({active,over})=>{
        setMoving('')
        if(over && active.id!==over.id)
          change(d=>joinContacts(getEntry(d,sectionId,entry.id),String(active.id),String(over.id)))
      }}>
      {rows.map(row=>row.some(l=>l.visible) && <ContactRow key={row[0]!.id} {...props} row={row}/>)}
      {createPortal(<DragOverlay dropAnimation={null}>
        {source && <span className="contact-ghost">{source.filter(l=>l.visible).map(l=>l.text.trim()||l.name).join(' | ')}</span>}
      </DragOverlay>,document.body)}
    </DndContext>
  </div>
}
