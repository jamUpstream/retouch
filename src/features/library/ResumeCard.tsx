import { useDraggable, useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import type { Resume } from '../../domain/resume'
import type { ReactNode } from 'react'
import { OptionsMenu } from '../../components/OptionsMenu'
import { layouts } from '../../domain/templates'
import { alignment,appearance,heading,headingTint } from '../../layout/content'

export function FolderButton({id,name,count,active,pick}: {
  id: string; name: string; count: number; active: boolean; pick: () => void
}) {
  const {setNodeRef,isOver} = useDroppable({id, data:{folder:true}})
  return <button ref={setNodeRef} className={isOver ? 'over' : ''} aria-pressed={active} onClick={pick}>
    <span>{name}</span><small>{count}</small>
  </button>
}

export function ResumeCard({resume, children}: {resume: Resume; children: ReactNode}) {
  const {id,title,template,updatedAt,deletedAt} = resume
  const {setNodeRef,attributes,listeners,setActivatorNodeRef,transform,isDragging} = useDraggable({id,disabled: !!deletedAt})
  const drop = useDroppable({id})
  const sections = resume.sections.filter(s => s.visible)
  const name = sections.find(s=>s.type==='Personal info')?.entries.find(e=>e.visible)?.lines.find(l=>l.name==='Full name' && l.visible)
  const layout=layouts[template]
  const face=appearance(resume.style,'Full name',name?.format,template)
  return <article ref={drop.setNodeRef} className={drop.isOver && !isDragging ? 'over' : ''}>
    <div ref={setNodeRef} className={'card' + (isDragging ? ' dragging' : '')}
      style={{transform: CSS.Translate.toString(transform)}}>
      <div className="card-top">
        {!deletedAt && <button className="grip" ref={setActivatorNodeRef} {...listeners} {...attributes}
          aria-label={'Drag ' + title} title="Drag to reorder or move to a folder. Use options for keyboard controls.">⠿</button>}
        <OptionsMenu label={'Options for ' + title}>{children}</OptionsMenu>
      </div>
      <a aria-label={'Open ' + title} href={'/editor/' + id}>
        <div className="card-frame">
          <div className="sheet" style={{backgroundImage:layout.rail?'linear-gradient(90deg,'+resume.style.accent+' 2.4%,white 2.4%)':undefined}}>
            {template==='Photo' && resume.photo && <img src={resume.photo} alt="" style={{float:'right',width:'28%',marginLeft:6,borderRadius:resume.photoShape==='Circle'?'50%':0}}/>}
            <div style={{textAlign:alignment(resume,'Full name',name?.format),color:face.color,
              fontWeight:face.bold?700:400,fontStyle:face.italic?'italic':'normal',
              fontSize:Math.min(22,Math.max(13,face.size*.48))}}>{name?.text || resume.target || title}</div>
            {sections.filter(s=>s.type!=='Personal info').slice(0,4).map(section => {
              const label=appearance(resume.style,heading,section.format,template)
              return <div key={section.id} style={{marginBottom:layout.sectionGap*.65}}>
                <strong style={{display:'block',textAlign:alignment(resume,heading,section.format),color:label.color,
                  fontWeight:label.bold?700:400,background:layout.band?headingTint(resume.style.accent):undefined,
                  borderBottom:layout.rule?'1px solid '+resume.style.accent:undefined}}>{section.heading}</strong><i/><i/>
              </div>
            })}
          </div>
        </div>
        <strong className="card-title">{title}</strong>
      </a>
      <small>{template} · {deletedAt ? 'Deleted' : 'Edited'} {new Date(deletedAt ?? updatedAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small>
    </div>
  </article>
}
