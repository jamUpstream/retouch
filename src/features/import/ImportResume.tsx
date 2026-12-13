import { useEffect,useRef,useState } from 'react'
import { createPortal } from 'react-dom'
import { Suggest } from '../ai/Suggest'
import { toast } from '../../components/Toast'
import { TrashIcon } from '../../components/TrashIcon'
import { useConfirm } from '../../components/ConfirmAction'
import { resumeSchema,type Resume } from '../../domain/resume'
import { deleteLine,getEntry,getSection,updateText } from '../../domain/editor'
import { readResume,ImportError } from '../../import/read'
import { structure } from '../../import/structure'
import { storageMessage } from '../../storage/guest'
import { library,session } from '../../storage/account'
import { preferences } from '../../storage/preferences'
import { openCreatedResume } from '../editor/openCreatedResume'
import './import.css'

type Deletion={label:string; restore:(doc:Resume)=>void}
type Props={
  initiallyOpen?:boolean
  folder?:string|null
  template?:Resume['template']
  beforeSave?:()=>Promise<boolean>
  reviewed?:Resume
  onReview?:(doc:Resume)=>void
}

function DropArea({choose}:{choose:(file:File)=>void}) {
  const [over,setOver]=useState(false)
  return <div className={'import-area'+(over?' over':'')}
    onDragOver={e=>{e.preventDefault();setOver(true)}}
    onDragLeave={()=>setOver(false)}
    onDrop={e=>{
      e.preventDefault()
      setOver(false)
      const file=e.dataTransfer.files[0]
      if(file) choose(file)
    }}>
    <label>Drop your old resume here
      <span>Choose a PDF, DOCX or TXT · Up to 5 MB</span>
      <input type="file" aria-label="Choose resume file" accept=".pdf,.docx,.txt" onChange={e=>{
        const file=e.target.files?.[0]
        e.target.value=''
        if(file) choose(file)
      }}/>
    </label>
  </div>
}

export function ImportResume(props:Props) {
  const [open,setOpen]=useState(!!props.initiallyOpen)
  const [file,setFile]=useState<File>()
  function begin(next?:File) {setFile(next);setOpen(true)}
  return <>
    {props.beforeSave?<button className="editor-import" type="button" aria-label="Import" title="Import" onClick={()=>begin()}>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6"/></svg>
      <span>Import</span>
    </button>:
      props.reviewed?<div className="reviewed"><strong>{props.reviewed.title}</strong>
        <button type="button" onClick={()=>begin()}>Review again</button></div>:<DropArea choose={begin}/>}
    {open && createPortal(<Review {...props} file={file} close={()=>{setOpen(false);setFile(undefined)}}/>,document.body)}
  </>
}

function Review({file,close,onReview,reviewed,template,folder,beforeSave}:Props & {file?:File;close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  const confirm=useConfirm()
  const initialDraft=useRef(reviewed)
  const [source,setSource]=useState(file)
  const [draft,setDraft]=useState(reviewed)
  const [deletions,setDeletions]=useState<Deletion[]>([])
  const last=deletions.at(-1)
  const [original,setOriginal]=useState('')
  const [manual,setManual]=useState<string>()
  const [problem,setProblem]=useState('')
  const [saving,setSaving]=useState(false)
  const busy=!!source && !draft && !problem
  useEffect(()=>{ref.current?.showModal()},[])
  useEffect(()=>{
    if(!source) return
    const controller=new AbortController()
    const signal=controller.signal
    readResume(source,signal).then(text=>{
      if(signal.aborted) return
      initialDraft.current=structure(text,source.name,template??preferences().template)
      setDraft(initialDraft.current)
      setOriginal(text)
    }).catch(error=>{
      if(!signal.aborted) setProblem(error instanceof ImportError?error.message:'Could not read this file. Try another resume.')
    })
    return ()=>controller.abort()
  },[source,template])
  useEffect(()=>{
    ref.current?.querySelector<HTMLElement>('h2')?.focus()
  },[busy,problem,!!draft,manual!==undefined])
  function choose(next?:File) {
    setDeletions([])
    setSource(next)
    setDraft(undefined)
    setOriginal('')
    setProblem('')
  }
  function discard() {
    if(saving) return
    if(draft!==initialDraft.current || (manual!==undefined && manual!==original)){
      confirm({title:'Discard import changes?',description:'Your edits in this review will be lost. The original file stays intact.',
        action:'Discard changes',onConfirm:close})
    } else close()
  }
  function rebuild() {
    if(manual===undefined || !draft) return
    try {
      const parsed=structure(manual,'resume',draft.template)
      setDraft({...draft,sections:parsed.sections})
      setDeletions([])
      setOriginal(manual)
      setManual(undefined)
    } catch(error) {
      toast('error',error instanceof ImportError?error.message:'Could not read these sections.')
    }
  }
  async function accept() {
    if(!draft||saving) return
    if(!draft.title.trim()) {toast('error','Give the resume a name.');return}
    if(!draft.sections.some(s=>s.entries.some(e=>[...e.lines,...e.bullets].some(l=>l.text.trim())))) {
      toast('error','Add some resume text before continuing.')
      return
    }
    const checked=resumeSchema.safeParse({...draft,folder:folder??null,updatedAt:Date.now()})
    if(!checked.success) {toast('error','Check the resume name and section lengths.');return}
    if(onReview) {
      onReview(checked.data)
      close()
      return
    }
    setSaving(true)
    try {
      if(beforeSave && !await beforeSave()) {
        toast('error','Your open resume has unsaved changes. Cancel and resolve them before importing.')
        setSaving(false)
        return
      }
      await library({type:'create',resume:checked.data})
      openCreatedResume(checked.data.id,'create')
    } catch(error) {
      setSaving(false)
      toast('error',storageMessage(error))
    }
  }
  return <dialog className="workspace import-dialog" ref={ref} aria-labelledby="import-title"
    onCancel={e=>{e.preventDefault();discard()}}
    onKeyDown={e=>{if(e.ctrlKey||e.metaKey)e.stopPropagation()}}>
    <div className="import-heading">
      <h2 id="import-title" tabIndex={-1}>{manual!==undefined?'Edit extracted text':draft?'Check what we read':busy?'Reading your resume…':
        problem?'Couldn’t import this file':'Bring your old resume'}</h2>
      <button className="dialog-close" type="button" disabled={saving} aria-label="Close import" onClick={discard}>×</button>
    </div>
    {last && draft && manual===undefined && <div className="import-undo">
      <span role="status">{last.label} removed</span>
      <button type="button" disabled={saving} onClick={()=>{
        const next=structuredClone(draft)
        last.restore(next)
        setDraft(next)
        setDeletions(deletions.slice(0,-1))
      }}>Undo</button>
    </div>}
    <div className="import-scroll" inert={saving} key={manual!==undefined?'manual':draft?.id??source?.name??'choose'}>
      {manual!==undefined?<div className="manual-import">
        <p>Put headings like Summary, Experience, Education and Skills on separate lines. Start bullets with a dash.</p>
        <label>Resume text<textarea value={manual} onChange={e=>setManual(e.target.value)}/></label>
        <Suggest task="import" source={manual} accept={setManual}/>
        <small>Rebuilding replaces the fields you edited in this review. Your original file stays intact.</small>
      </div>:busy?<p role="status">Reading {source.name} on this device…</p>:draft?
        <ReviewFields {...{draft,original,setDraft,setManual}} record={item=>setDeletions(prev=>[...prev,item])}/>:<>
          {problem?<p role="alert">{problem}</p>:<p>Review the text before saving a new copy. Your current resume stays intact.</p>}
          <DropArea choose={choose}/>
          <small>{session.user?'Files are read on this device. Only the reviewed resume is saved to your account.':'Files are read on this device. Nothing is uploaded.'}</small>
        </>}
    </div>
    <div className="import-actions">
      {manual!==undefined?<><button type="button" onClick={()=>manual===original?setManual(undefined):confirm({
        title:'Discard text edits?',description:'Your changes to the extracted text will be lost.',
        action:'Discard changes',onConfirm:()=>setManual(undefined)
      })}>Back</button>
        <button type="button" className="primary" onClick={()=>confirm({
          title:'Rebuild sections?',description:'This replaces the current sections and any field edits with the extracted text.',
          action:'Rebuild sections',onConfirm:rebuild
        })}>Rebuild sections</button></>:<>
      <button type="button" disabled={saving} onClick={discard}>Cancel</button>
      {draft && <>
        <button type="button" disabled={saving} onClick={()=>confirm({
          title:'Change file?',description:'This clears the current review and its edits so you can choose another file.',
          action:'Change file',onConfirm:()=>choose()
        })}>Change file</button>
        <button type="button" className="primary" disabled={saving} onClick={accept}>
          {saving?'Saving…':onReview?'Use this resume':'Save new copy'}
        </button>
      </>}
      </>}
    </div>
  </dialog>
}

function ReviewFields({draft,original,setDraft,setManual,record}:{
  draft:Resume;original:string;setDraft:(doc:Resume)=>void;setManual:(text:string)=>void
  record:(item:Deletion)=>void
}) {
  const confirm=useConfirm()
  function edit(id:string,text:string) {
    const next=structuredClone(draft)
    updateText(next,id,text)
    setDraft(next)
  }
  function trash(label:string,remove:(doc:Resume)=>void,restore:Deletion['restore']) {
    return <button type="button" className="import-trash" aria-haspopup="dialog" aria-label={'Delete '+label}
      title={'Delete '+label} onClick={event=>{
        const keyboard=event.currentTarget.matches(':focus-visible')
        confirm({title:'Delete '+label+'?',description:'This removes it from your import draft. You can undo it during review.',
          action:'Delete',onConfirm:()=>{
            const next=structuredClone(draft)
            remove(next)
            record({label,restore})
            setDraft(next)
            if(keyboard) requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.import-undo button')?.focus())
          }})
      }}><TrashIcon/></button>
  }
  const headings=draft.sections.filter(s=>s.type!=='Personal info').map(s=>s.heading||s.type)
  return <>
    <p>Check the fields before saving. Images and formatting aren’t imported.</p>
    <div className="detected">
      <span>{headings.join(' · ')||'No section headings recognized.'}</span>
      {original && <button type="button" onClick={()=>setManual(original)}>Edit extracted text</button>}
    </div>
    <label>Resume name<input value={draft.title} maxLength={120} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    {!draft.sections.length && <p>All sections removed. Undo a deletion or choose another file.</p>}
    {draft.sections.map((s,i)=><div className="review-section" key={s.id}>
      <details open={s.type==='Personal info'}>
      <summary>{s.heading||s.type}<small>{s.entries.length>1?s.entries.length+' entries':s.entries[0]?.lines.find(l=>l.text)?.text.slice(0,52)}</small></summary>
      {s.type!=='Personal info' && <label>Section heading<input maxLength={120} value={s.heading} onChange={e=>edit(s.id,e.target.value)}/></label>}
      {s.entries.map((entry,j)=><div className="review-entry" key={entry.id}>
        {s.entries.length>1 && <div className="review-entry-title"><strong>Entry {j+1}</strong>
          {trash('Entry '+(j+1),d=>getSection(d,s.id).entries.splice(j,1),
            d=>getSection(d,s.id).entries.splice(j,0,entry))}
        </div>}
        {[...entry.lines,...entry.bullets].filter(l=>l.visible).map(line=>{
          const bullet=entry.bullets.indexOf(line)
          const label=bullet<0?line.name+' line':'Bullet '+(bullet+1)
          return <div className="review-field" key={line.id}><label>{line.name}
          <textarea rows={1} maxLength={20000} value={line.text} onChange={e=>edit(line.id,e.target.value)}/>
          </label>
          {trash(label,d=>deleteLine(d,line.id),d=>{
            const target=getEntry(d,s.id,entry.id)
            if(bullet>=0) target.bullets.splice(bullet,0,line)
            else updateText(d,line.id,line.text)
          })}
        </div>})}
      </div>)}
      </details>
      {trash((s.heading.trim()||s.type)+' section',d=>d.sections.splice(i,1),d=>d.sections.splice(i,0,s))}
    </div>)}
  </>
}

