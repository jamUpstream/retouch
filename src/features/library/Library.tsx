import { ImportResume } from '../import/ImportResume'
import { useEffect, useRef, useState } from 'react'
import { DndContext, PointerSensor, pointerWithin, useSensor, useSensors } from '@dnd-kit/core'
import { SettingsLink } from '../../components/SettingsLink'
import { useConfirm } from '../../components/ConfirmAction'
import { OptionsMenu } from '../../components/OptionsMenu'
import { toast } from '../../components/Toast'
import { Skeleton } from '../../components/Skeleton'
import { GoogleOption } from '../../components/GuestControls'
import { storageMessage } from '../../storage/guest'
import { library,session,migrationError,profileName } from '../../storage/account'
import { Avatar,Profile } from './Profile'
import { filterResumes, type Library, type Action } from '../../domain/library'
import { FolderButton, ResumeCard } from './ResumeCard'
import '../../styles/workspace.css'
import './library.css'

type Panel = 'rename' | 'folder' | 'move' | 'profile' | 'purge'

export default function LibraryPage() {
  const confirm=useConfirm()
  const [data,setData] = useState<Library>()
  const [importOnLoad]=useState(()=>new URLSearchParams(location.search).has('import'))
  useEffect(()=>{
    if(importOnLoad) history.replaceState(history.state,'','/resumes')
  },[importOnLoad])
  const [folder,setFolder] = useState('all')
  const [query,setQuery] = useState('')
  const [selected,select] = useState('')
  const [removal,setRemoval]=useState<{id:string;revision:number;title:string}>()
  const [panel,setPanel] = useState<Panel>()
  const [name,setName]=useState(profileName)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const sensors = useSensors(useSensor(PointerSensor,{activationConstraint:{distance:6}}))
  useEffect(() => {
    document.title = 'My resumes · Retouch'
    let live = true
    function refresh() {
      library().then(value => { if (live) {
        setData(value)
        setFolder(id=>id==='trash'||value.folders.some(f=>f.id===id)?id:'all')
        setError('')
      } })
        .catch(err => { if (live) setError(storageMessage(err)) })
    }
    refresh()
    window.addEventListener('pageshow',refresh)
    window.addEventListener('focus',refresh)
    return () => {
      live = false
      window.removeEventListener('pageshow',refresh)
      window.removeEventListener('focus',refresh)
    }
  },[])
  useEffect(()=>{ if(data && error) toast('error',error) },[data,error])
  useEffect(() => {
    if (panel) {
      dialog.current?.showModal()
      dialog.current?.querySelector<HTMLElement>('input,select')?.focus()
    }
  },[panel])

  if (!data) return error ? <main className="workspace loading">
    <p role="alert">{error}</p><button onClick={() => location.reload()}>Try again</button></main> : <Skeleton/>
  const folders = [{id:'all',name:'All resumes'}, ...data.folders, {id:'trash',name:'Trash'}]
  const cards = filterResumes(data,folder,query)
  const selectedItem = cards.find(r => r.id === selected)
  const activeFolder=data.folders.find(f=>f.id===folder)
  const createURL = activeFolder ? '/start?folder=' + folder : '/start'
  function open(view: Panel) {
    setError('')
    setPanel(view)
  }
  function pick(id: string) {
    setFolder(id)
    setQuery('')
    setError('')
  }
  async function save(action: Action, message: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await library(action)
      setData(result)
      if (action.type === 'folder') pick(result.folders.at(-1)!.id)
      if (action.type === 'deleteFolder') pick('all')
      if (action.type === 'rename') setQuery('')
      dialog.current?.close()
      toast('success',message)
    } catch (err) {
      toast('error',storageMessage(err))
    } finally { setBusy(false) }
  }
  function move(id: string, to: string) {
    if (to === 'trash') {
      const resume=cards.find(r=>r.id===id)
      if(!resume || resume.deletedAt!==null) return
      return confirm({
        title:'Move to Trash?',
        description:'“'+resume.title+'” will move to Trash. You can restore it later.',
        action:'Move to Trash',onConfirm:()=>save({type:'trash',id},'Moved to Trash.')
      })
    }
    return save({type:'move',id,folder:to === 'all' ? null : to},
      'Moved to ' + folders.find(f => f.id === to)?.name + '.')
  }

  return <DndContext sensors={sensors} collisionDetection={pointerWithin}
    onDragEnd={({active,over}) => {
      if (!over || over.id === active.id) return
      const id = String(active.id)
      if (over.data.current?.folder) void move(id,String(over.id))
      else void save({type:'order',id,over:String(over.id)}, 'Order saved.')
    }}>
    <div className="workspace library">
      <aside>
        <a href="/" className="brand">Retouch<span>.</span></a>
        <a className="primary" href={createURL}>+ New resume</a>
        <nav className="folders" aria-label="Folders">
          {folders.map(f => <FolderButton key={f.id} {...f} count={filterResumes(data,f.id).length}
            active={folder === f.id} pick={() => pick(f.id)}/>)}
          <button onClick={() => open('folder')}>+ New folder</button>
        </nav>
        <button className="profile-trigger" aria-label="Profile" onClick={()=>open('profile')} aria-haspopup="dialog">
          <Avatar name={name}/>
          <span><strong>{name}</strong><small>View profile</small></span>
          <span aria-hidden="true">›</span>
        </button>
        <SettingsLink/>
        <a href="/" className="text-link">Back to home page</a>
      </aside>
      <main>
        <div className="lib-head">
          <h1>My resumes</h1>
          <SettingsLink/>
          <input type="search" placeholder="Search your resumes" aria-label="Search resumes"
            value={query} onChange={e => setQuery(e.target.value)}/>
        </div>
        {!session.user && <div className="guest-note"><p>{session.google?
          'Sign in to move this browser’s resumes and Trash to your account.':'Saved on this device only.'}</p><GoogleOption/></div>}
        {migrationError && <div className="guest-note" role="alert"><p>{migrationError}</p>
          <button onClick={()=>location.reload()}>Retry transfer</button></div>}
        <div className="tools"><ImportResume initiallyOpen={importOnLoad} folder={activeFolder?.id}/>
          <a className="text-link" href="/analyze">Resume analyzer</a>
          <a className="text-link" href={createURL}>Start from a template</a>
        </div>
        <div className="lib-row">
          <div className="folder-title">
            <h2>{folders.find(f => f.id === folder)?.name}</h2>
            {activeFolder && <OptionsMenu label={'Folder options for '+activeFolder.name}>
              <button className="destructive" disabled={busy} aria-haspopup="dialog" onClick={()=>confirm({
                title:'Delete “'+activeFolder.name+'”?',
                description:'Only the folder will be deleted. Your resumes will stay in All resumes. Items in Trash will stay there.',
                action:'Delete folder',
                onConfirm:()=>save({type:'deleteFolder',id:activeFolder.id,revision:activeFolder.revision},'Folder deleted. Your resumes are safe.')
              })}>Delete folder</button>
            </OptionsMenu>}
          </div>
          <button onClick={() => open('folder')}>+ New folder</button>
        </div>
        {cards.length ? <div className="cards">
          {cards.map((resume,index) => {
            const {id} = resume
            const previous = cards[index-1], next = cards[index+1]
            return <ResumeCard key={id} resume={resume}>
              {resume.deletedAt!==null ? <>
                <button onClick={()=>save({type:'restore',id},'Resume restored.')}>Restore</button>
                <button className="destructive" onClick={()=>{
                  setRemoval({id,revision:resume.revision,title:resume.title})
                  open('purge')
                }}>Delete permanently</button>
              </> :
                <>
                  <button onClick={()=>{select(id); open('rename')}}>Rename</button>
                  <button onClick={()=>location.assign('/analyze?id='+id)}>Analyze resume</button>
                  <button onClick={()=>save({type:'duplicate',id},'Copy saved.')}>Duplicate</button>
                  <button onClick={()=>{select(id); open('move')}}>Move to folder</button>
                  {previous && <button onClick={()=>save({type:'order',id,over:previous.id},'Order saved.')}>Move earlier</button>}
                  {next && <button onClick={()=>save({type:'order',id,over:next.id},'Order saved.')}>Move later</button>}
                  <button className="destructive" aria-haspopup="dialog" onClick={()=>move(id,'trash')}>Move to Trash</button>
                </>}
            </ResumeCard>
          })}
        </div> : <div className="empty">
          <h3>{query ? 'No matching resumes' : folder === 'trash' ? 'Trash is empty' : 'Nothing here yet'}</h3>
          {query ? <button onClick={() => setQuery('')}>Clear search</button> : folder !== 'trash' &&
            <a href={createURL} className="primary">Create a resume</a>}
        </div>}
      </main>
      <nav className="mobile-bar" aria-label="Library">
        <a href="/resumes" aria-current="page">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>
          </svg>
          Home
        </a>
        <a className="primary" href={createURL} aria-label="+ Create" title="Create a resume">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>
        </a>
        <button onClick={() => open('profile')} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="7.5" r="4.25"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>
          </svg>
          Profile
        </button>
      </nav>
      <dialog ref={dialog} className={panel==='profile'?'profile-dialog':undefined} aria-labelledby="panel-title" aria-describedby={panel==='purge'?'purge-info':undefined}
        onClose={() => {setPanel(undefined);setRemoval(undefined);setError('')}}>
        <div className="lib-row">
          <h2 id="panel-title">{panel==='purge'?'Delete permanently?':panel === 'profile' ? 'Profile' : panel === 'folder' ? 'New folder' :
            panel === 'rename' ? 'Rename resume' : panel === 'move' ? 'Move to folder' : selectedItem?.title}</h2>
          <button className="dialog-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
        </div>
        {panel==='purge' && removal && <>
          <p id="purge-info">“{removal.title}” will be permanently deleted from {session.user?'your account':'this browser'}. This can’t be undone.</p>
          <div className="purge-actions">
            <button disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
            <button className="primary" disabled={busy} onClick={()=>save({type:'purge',id:removal.id,revision:removal.revision},'Resume permanently deleted.')}>Delete permanently</button>
          </div>
        </>}
        {panel==='profile' && <Profile data={data} name={name} setName={setName} browse={id=>{
          pick(id)
          dialog.current?.close()
          window.scrollTo(0,0)
        }}/>}
        {(panel === 'folder' || panel === 'rename') && <form onSubmit={e => {
          e.preventDefault()
          const value = String(new FormData(e.currentTarget).get('value')).trim()
          if (!value) { toast('error','Enter a name.'); return }
          if (panel === 'folder') void save({type:'folder',name:value}, 'Folder created.')
          else void save({type:'rename',id:selected,title:value}, 'Name saved.')
        }}>
          <input name="value" aria-label={panel === 'folder' ? 'Folder name' : 'Resume name'} required
            maxLength={panel === 'folder' ? 50 : 120} defaultValue={panel === 'rename' ? selectedItem?.title : ''}/>
          <button className="primary" disabled={busy}>Save</button>
        </form>}
        {panel === 'move' && <form onSubmit={e => {
          e.preventDefault()
          void move(selected,String(new FormData(e.currentTarget).get('folder')))
        }}>
          <select aria-label="Destination" name="folder" defaultValue={selectedItem?.folder ?? 'all'}>
            <option value="all">No folder</option>
            {data.folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <button className="primary" disabled={busy}>Move</button>
        </form>}
      </dialog>
    </div>
  </DndContext>
}
