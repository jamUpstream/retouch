import { ImportResume } from '../import/ImportResume'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SettingsLink } from '../../components/SettingsLink'
import { BackLink } from '../../components/BackLink'
import { useConfirm } from '../../components/ConfirmAction'
import { toast } from '../../components/Toast'
import { Skeleton } from '../../components/Skeleton'
import { strength } from '../../domain/editor'
import { loadFonts } from '../../layout/fonts'
import { browserMeasure,paginate } from '../../layout/pages'
import { StylePanel } from './StylePanel'
import { ExportDialog } from './ExportDialog'
import { Preview } from '../library/Preview'
import { kinds, newLine, newSection, newEntry, withContactFields, type Resume } from '../../domain/resume'
import { storageMessage } from '../../storage/guest'
import { openResume } from '../../storage/account'
import { Blocks, Guided } from './Blocks'
import { EditorUsage } from '../ai/Usage'
import { formatShortcut } from './LineTools'
import { Paper } from './Paper'
import { useDocument } from './useDocument'
import { usePhoto } from './usePhoto'
import { confirmCreation } from './openCreatedResume'
import '../../styles/workspace.css'
import './editor.css'

const mobileTabs=[
  {name:'Edit',tab:'Blocks',icon:'M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M9 15l1-4 9-9 3 3-9 9-4 1Zm8-11 3 3'},
  {name:'Guided',tab:'Guided',icon:'m3 6 2 2 4-4M12 6h9M3 13l2 2 4-4M12 13h9M4 20h17'},
  {name:'Style',tab:'Style',icon:'M4 7V4h16v3M12 4v16M8 20h8'},
  {name:'Preview',tab:'Preview',icon:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'}
]

export default function Editor() {
  const [initial,setInitial] = useState<Resume>()
  const [problem,setProblem] = useState('')
  const [pending,setPending]=useState(false)
  useEffect(()=>{
    const id=location.pathname.split('/')[2]??''
    openResume(id).then(({doc:item,pending})=>{
      if (!item) setProblem('This resume isn’t available in this browser.')
      else {
        setPending(pending)
        setInitial(withContactFields(item))
        document.title=item.title+' · Retouch'
      }
    }).catch(err=>setProblem(storageMessage(err)))
  },[])
  if (problem) return <main className="workspace editor-message"><p role="alert">{problem}</p><a href="/resumes">← My resumes</a></main>
  if (initial?.deletedAt) return <Preview resume={initial}/>
  return initial ? <Workspace initial={initial} pending={pending}/> : <Skeleton/>
}

function Workspace({initial,pending}:{initial:Resume;pending:boolean}) {
  const confirm=useConfirm()
  useEffect(()=>confirmCreation(initial.id),[initial.id])
  const {history,dispatch,change,status,error,flush,saveNow,saveCopy}=useDocument(initial,pending)
  const doc=history.current
  const photo=usePhoto(doc,change)
  useEffect(()=>{document.title=doc.title+' · Retouch'},[doc.title])
  const rename=useRef<HTMLDialogElement>(null)
  const [filename,setFilename]=useState('')
  const nameButton=<button type="button" className="filename" aria-label={'Rename resume: '+doc.title}
    aria-haspopup="dialog" title={'Rename '+doc.title} onClick={()=>{
      setFilename(doc.title)
      rename.current?.showModal()
      requestAnimationFrame(()=>rename.current?.querySelector('input')?.select())
    }}>
    <span>{doc.title}</span>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 5l4 4M4 16 17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1z"/>
    </svg>
  </button>
  const [target]=useState(()=>{
    const params=new URLSearchParams(location.search)
    const type=kinds.find(k=>k===params.get('section'))
    if(!type||params.get('from')!=='analyzer') return
    const node=params.get('node')
    const section=initial.sections.find(s=>s.id===node||s.entries.some(e=>[...e.lines,...e.bullets].some(l=>l.id===node)))
      ??initial.sections.find(s=>s.type===type&&s.visible)??initial.sections.find(s=>s.type===type)
    let advice=''
    try{advice=sessionStorage.getItem('retouch.fix.'+initial.id)??''}catch{}
    return {type,node,section,advice}
  })
  const [active,select] = useState(target?.section?.id ?? (target?'':doc.sections[0]?.id ?? ''))
  const [tab,setTab] = useState('Blocks')
  const [preview,setPreview] = useState(false)
  const [selected,choose]=useState('')
  const [exporting,setExporting]=useState(false)
  const [paged,setPaged]=useState(false)
  const [loaded,setLoaded]=useState('')
  useEffect(()=>{
    let live=true
    loadFonts(doc.style).then(()=>{if(live)setLoaded(doc.style.font)}).catch(()=>{
      if(live) toast('error','Couldn’t load fonts. Reload for Pages and PDF, or download DOCX or TXT.')
    })
    return ()=>{live=false}
  },[doc.style.font])
  const pages=useMemo(()=>loaded===doc.style.font && (paged || exporting)
    ?paginate(doc,browserMeasure()):undefined,[doc,loaded,paged,exporting])
  const panel = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!target) return
    const frame=requestAnimationFrame(()=>{
      const fields=panel.current?.querySelectorAll<HTMLElement>('[data-node]')
      const field=Array.from(fields??[]).find(el=>el.dataset.node===target.node)
      const start=field??panel.current?.querySelector<HTMLElement>(target.section?'.expanded button':'.add-section select')
      start?.focus({preventScroll:true})
      start?.scrollIntoView({block:'center'})
    })
    return ()=>cancelAnimationFrame(frame)
  },[target])
  useEffect(()=>{
    if(doc.template==='Photo') {
      panel.current?.scrollTo(0,0)
      if(!doc.photo) setPaged(false)
    }
  },[doc.template])
  const {score,next}=strength(doc)
  const props={doc,change,active,select}
  useEffect(()=>{
    if (tab!=='Blocks') panel.current?.scrollTo(0,0)
    else panel.current?.querySelector('.expanded')?.scrollIntoView({block:'nearest'})
  },[active,tab])
  function followSuggestion() {
    if (!next) return
    const [type,field] = next
    const section = doc.sections.find(s=>s.type===type && s.visible) ?? doc.sections.find(s=>s.type===type) ?? newSection(type)
    const entry = section.entries.find(e=>e.visible) ?? newEntry(type)
    const bullet = field==='Bullet' && !entry.bullets.some(b=>b.visible) ? newLine('Bullet') : null
    if (!doc.sections.includes(section) || !section.visible || !section.entries.includes(entry) || bullet) {
      change(d=>{
        let target=d.sections.find(s=>s.id===section.id)
        if (!target) { target=structuredClone(section); d.sections.push(target) }
        target.visible=true
        let first=target.entries.find(e=>e.id===entry.id)
        if (!first) { first=structuredClone(entry); target.entries.push(first) }
        if (bullet) first.bullets.push(bullet)
      })
    }
    setTab('Blocks')
    setPreview(false)
    select(section.id)
    requestAnimationFrame(()=>{
      const fields=panel.current?.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('input,textarea')
      const target=Array.from(fields ?? []).find(el=>el.dataset.line===field && el.dataset.entry===entry.id)
      target?.focus()
    })
  }
  const exit = async (e:React.MouseEvent<HTMLAnchorElement>)=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    const href=e.currentTarget.href
    if (await flush()) location.assign(href)
  }
  return <div onKeyDown={e=>formatShortcut(e,doc,change,confirm)} onFocus={e=>{if(e.target.dataset.node)choose(e.target.dataset.node)}} className={'workspace editor '+(preview?'previewing':'editing')}>
    <header className="editor-bar">
      <div className="editor-return">
        <BackLink href="/resumes" onClick={exit}>My resumes</BackLink>
        {nameButton}
      </div>
      <small className="save-status" role="status" title={status} data-state={status}>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9"/>
          <path d={status==='Saved'?'m8 12 3 3 5-6':status==='Unsaved'?'M12 7v6m0 4v0':'M12 7v5l3 2'}/>
        </svg>
        <span>{status}</span>
      </small>
      <div className="editor-tools">
        {(['undo','redo'] as const).map(action=>{
          const label=action==='undo'?'Undo':'Redo'
          return <button key={action} aria-label={label} title={label}
            disabled={!(action==='undo'?history.past:history.future).length} onClick={()=>dispatch({type:action})}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path transform={action==='redo'?'translate(24 0) scale(-1 1)':undefined}
              d="M9 4 3 10l6 6M3 10h10a7 7 0 0 1 7 7v2"/></svg>
            <span>{label}</span>
          </button>
        })}
      </div>
      <SettingsLink onClick={exit}/>
      <ImportResume beforeSave={flush} template={doc.template} folder={doc.folder}/>
      <button className="primary editor-export" aria-label="Export" title="Export" onClick={()=>setExporting(true)}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>
        <span>Export</span>
      </button>
    </header>
    <dialog ref={rename} className="rename-dialog" aria-labelledby="rename-title" onKeyDown={e=>e.stopPropagation()}>
      <form onSubmit={e=>{
        e.preventDefault()
        const title=filename.trim()
        if(!title) return
        if(title!==doc.title) change(d=>{d.title=title})
        rename.current?.close()
      }}>
        <h2 id="rename-title">Rename resume</h2>
        <label>File name<input value={filename} required maxLength={120} autoComplete="off"
          onChange={e=>setFilename(e.target.value)} aria-describedby="name-help"/></label>
        <small id="name-help">This name appears in My resumes and on downloaded files.</small>
        <div>
          <button type="button" onClick={()=>rename.current?.close()}>Cancel</button>
          <button className="primary" disabled={!filename.trim()}>Rename</button>
        </div>
      </form>
    </dialog>
    {exporting && <ExportDialog doc={doc} nameButton={nameButton} pages={pages} close={()=>setExporting(false)}
      preview={()=>{setExporting(false);setPreview(true);setPaged(true)}}/>}
    {error && <div className="editor-notice">
      <span>{error}</span><button onClick={saveNow}>Retry</button><button onClick={saveCopy}>Save a copy</button>
    </div>}
    <div className="editor-body">
      <aside aria-label="Resume editor">
        {tab==='Blocks' && nameButton}
        <div className="segments">
          {['Blocks','Guided','Style'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}
        </div>
        <div className="strength">
          <strong>Resume strength {score}%</strong>
          {next ? <button onClick={followSuggestion}>{next[2]}</button> : <small>Core fields complete</small>}
          <progress max="100" value={score} aria-label="Resume strength"/>
          <div className="editor-analysis">
            <EditorUsage/>
            <a href={'/analyze?id='+doc.id} onClick={exit}>{target?'Check again':'Analyze resume'}</a>
          </div>
          {target?.advice && tab==='Blocks' && <small className="fix-tip">{target.advice}</small>}
        </div>
        <div className="panel-scroll" ref={panel}>
          {photo.controls}
          {tab==='Blocks' ? <Blocks {...props} initialKind={target?.type}/> : tab==='Guided' ? <Guided {...props}/> :
            <StylePanel {...{doc,change,selected,choose}}/>}
        </div>
      </aside>
      <Paper {...{doc,change,select,paged,setPaged,pages}} photo={photo.slot}/>
    </div>
    <nav className="editor-nav" aria-label="Resume tools">
      {mobileTabs.map(item=><button key={item.tab} aria-pressed={(preview?'Preview':tab)===item.tab}
        onClick={()=>{
          setPreview(item.tab==='Preview')
          if(item.tab!=='Preview') setTab(item.tab)
        }}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d={item.icon}/></svg>
        {item.name}
      </button>)}
    </nav>
  </div>
}
