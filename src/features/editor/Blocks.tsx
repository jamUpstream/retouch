import { useState, type ReactNode } from 'react'
import { duplicateNode, kinds, newEntry, newLine, newSection, type Entry, type Resume, type Section } from '../../domain/resume'
import { getEntry, getSection, moveNode, updateText, type Change } from '../../domain/editor'
import { SortableList } from './SortableList'
import { OptionsMenu } from '../../components/OptionsMenu'
import { useConfirm } from '../../components/ConfirmAction'
import { Suggest } from '../ai/Suggest'

type Props = {doc:Resume;change:Change;active:string;select:(id:string)=>void}
const contacts: Record<string,React.InputHTMLAttributes<HTMLInputElement>> = {
  'Phone number': {type:'tel',autoComplete:'tel',placeholder:'+63 912 345 6789'},
  Email: {type:'email',autoComplete:'email',placeholder:'name@example.com'},
  LinkedIn: {type:'url',placeholder:'linkedin.com/in/yourname'},
  Website: {type:'url',placeholder:'yourportfolio.com'},
  'Contact line': {placeholder:'City or other details'}
}
const questions: Record<Section['type'],string> = {
  'Personal info':'How can employers reach you?', Summary:'What do you bring to this role?',
  Experience:'What did you do in this role?', Education:'Where did you study?',
  Skills:'Which skills do you use?', Projects:'What have you built?',
  Certifications:'What qualifications have you earned?', Custom:'What else would you like to share?'
}

function Actions<T extends Section | Entry>({node,label,items,change}: {
  node:T;label:string;items:(doc:Resume)=>T[];change:Change
}) {
  const confirm=useConfirm()
  const name='heading' in node ? node.heading.trim()||node.type : node.lines.find(l=>l.text.trim())?.text.slice(0,64)
  return <>
    {label==='entry' && <button onClick={()=>change(d=>{
      const item = items(d).find(x=>x.id===node.id)!
      item.visible = !item.visible
    })}>{node.visible ? 'Hide' : 'Show'} {label}</button>}
    <button onClick={()=>{
      const copy = duplicateNode(node)
      change(d=>{
        const list = items(d)
        list.splice(list.findIndex(x=>x.id===node.id)+1,0,copy)
      })
    }}>Duplicate {label}</button>
    <button className="destructive" aria-haspopup="dialog" onClick={()=>confirm({
      title:name?'Remove “'+name+'”?':'Remove this entry?',
      description:label==='section'?'This removes the whole section, including hidden entries. You can undo this change.':
        'This removes the entry and all its bullets. You can undo this change.',
      action:'Remove '+label,
      onConfirm:()=>change(d=>{
        const list=items(d)
        const index=list.findIndex(x=>x.id===node.id)
        if(index>=0) list.splice(index,1)
      })
    })}>Remove {label}</button>
  </>
}

function EntryFields({section,entry,index,handle,change}: {
  section:Section;entry:Entry;index:number;handle:ReactNode;change:Change
}) {
  const current = (d:Resume)=>getEntry(d,section.id,entry.id)
  const confirm=useConfirm()
  const multiple = section.entries.length > 1
  return <div className="entry-fields">
    <div className="entry-head">{multiple && handle}<strong>Entry {index+1}</strong>
      <span>{entry.visible ? '' : 'Hidden'}</span>
      <OptionsMenu label={'Entry '+(index+1)+' options'}>
        <Actions node={entry} label="entry" items={d=>getSection(d,section.id).entries} change={change}/>
      </OptionsMenu>
    </div>
    {entry.lines.map(line=>{
      const props = {'data-node':line.id,'data-line':line.name,'data-entry':entry.id,value:line.text,maxLength:20000,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>{
        const value = e.target.value
        change(d=>updateText(d,line.id,value),line.id)
      }}
      return <div key={line.id}><label>{line.name}
        {['Summary','Skills','Description'].includes(line.name) || line.text.includes('\n')
          ? <textarea {...props}/> : <input {...contacts[line.name]} {...props}/>}
      </label>
      {line.name==='Summary' && <Suggest task="summary" source={line.text} accept={value=>change(d=>updateText(d,line.id,value))}/>}
      </div>
    })}
    <SortableList items={entry.bullets} label={(_,i)=>'bullet '+(i+1)}
      move={(a,b)=>change(d=>moveNode(current(d).bullets,a,b))}>
      {(line,i,grip)=><div className="bullet-edit">
        <div>{grip}<label htmlFor={line.id}>Bullet {i+1}</label>
          <button aria-label={'Remove bullet '+(i+1)} aria-haspopup="dialog" onClick={()=>confirm({
            title:'Remove bullet '+(i+1)+'?',
            description:line.text.trim()?line.text.slice(0,160)+(line.text.length>160?'…':''):'This removes the empty bullet.',
            action:'Remove bullet',
            onConfirm:()=>change(d=>{
              const entry=current(d)
              entry.bullets=entry.bullets.filter(b=>b.id!==line.id)
            })
          })}>×</button>
        </div>
        <textarea data-node={line.id} id={line.id} data-entry={entry.id} data-line="Bullet" value={line.text} maxLength={20000} onChange={e=>{
          const value=e.target.value
          change(d=>updateText(d,line.id,value),line.id)
        }}/>
        <Suggest task="bullet" source={line.text} accept={value=>change(d=>updateText(d,line.id,value))}/>
      </div>}
    </SortableList>
    {section.type !== 'Personal info' && <button onClick={()=>{
      const line=newLine('Bullet')
      change(d=>current(d).bullets.push(line))
    }}>+ Add bullet</button>}
  </div>
}

function Fields({section,change}: {section:Section;change:Change}) {
  const current = (d:Resume)=>getSection(d,section.id)
  return <div className="fields">
    {!section.visible && <p>Hidden from the resume. Select the crossed-out eye to show this section.</p>}
    {section.type !== 'Personal info' && <label>Section heading
      <input data-node={section.id} maxLength={120} value={section.heading} onChange={e=>{
        const value=e.target.value
        change(d=>updateText(d,section.id,value),section.id)
      }}/>
    </label>}
    <label className="break-check"><input type="checkbox" checked={section.pageBreak}
      onChange={()=>change(d=>{current(d).pageBreak=!section.pageBreak})}/>Start on a new page</label>
    <SortableList items={section.entries} label={(_,i)=>'entry '+(i+1)}
      move={(a,b)=>change(d=>moveNode(current(d).entries,a,b))}>
      {(entry,index,handle)=><EntryFields {...{section,entry,index,handle,change}}/>}
    </SortableList>
    <button onClick={()=>{
      const entry = newEntry(section.type)
      change(d=>current(d).entries.push(entry))
    }}>+ Add entry</button>
  </div>
}

export function Blocks({doc,change,active,select,initialKind}:Props & {initialKind?:Section['type']}) {
  const [kind,setKind] = useState<Section['type']>(initialKind??'Projects')
  return <div className="blocks">
    <SortableList items={doc.sections} label={s=>s.heading || s.type} move={(a,b)=>change(d=>moveNode(d.sections,a,b))}>
      {(s,_,grip)=><>
        <div className={'block-title'+(active===s.id ? ' expanded' : '')}>
          {grip}
          <button aria-expanded={active===s.id} onClick={()=>select(active===s.id ? '' : s.id)}>{s.heading || s.type}</button>
          <button className="visibility" aria-label={(s.visible?'Hide ':'Show ')+(s.heading||s.type)}
            title={s.visible?'Hide section':'Show section'} onClick={()=>change(d=>{getSection(d,s.id).visible=!s.visible})}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {s.visible ? <>
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
                <circle cx="12" cy="12" r="3"/>
              </> : <path d="M3 3l18 18M9.5 5.3A10 10 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3 4M6 7C3.4 9 2 12 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.2M10 10a3 3 0 0 0 4 4"/>}
            </svg>
          </button>
          <OptionsMenu label={(s.heading || s.type)+' options'}>
            <Actions node={s} label="section" items={d=>d.sections} change={change}/>
          </OptionsMenu>
        </div>
        {active===s.id && <div className="block-reveal"><div><Fields section={s} change={change}/></div></div>}
      </>}
    </SortableList>
    <div className="add-section">
      <select aria-label="Section type" value={kind} onChange={e=>setKind(e.target.value as Section['type'])}>
        {kinds.map(name=><option key={name}>{name}</option>)}
      </select>
      <button onClick={()=>{
        const section = newSection(kind)
        change(d=>d.sections.push(section))
        select(section.id)
      }}>+ Add section</button>
    </div>
  </div>
}

export function Guided({doc,change,active,select}:Props) {
  const sections = doc.sections.filter(s=>s.visible)
  const index = Math.max(0,sections.findIndex(s=>s.id===active))
  const section = sections[index]
  if (!section) return <p>Show or add a section in Blocks to get started.</p>
  return <div className="guided">
    <div className="guide-nav">
      <small>Question {index+1} of {sections.length} · {section.heading}</small>
      <OptionsMenu label={(section.heading || section.type)+' options'}>
        <Actions node={section} label="section" items={d=>d.sections} change={change}/>
      </OptionsMenu>
    </div>
    <h2>{questions[section.type]}</h2>
    {section.type === 'Experience' && <p>Use a bullet for each task or result. Include numbers only if you know them.</p>}
    <div className="guide-nav">
      <button disabled={!index} onClick={()=>select(sections[index-1]!.id)}>Back</button>
      <button className="primary" onClick={()=>select(sections[(index+1)%sections.length]!.id)}>
        {index===sections.length-1 ? 'Review from start':'Next'}
      </button>
    </div>
    <Fields key={section.id} section={section} change={change}/>
  </div>
}
