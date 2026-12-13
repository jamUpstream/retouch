import { useRef,useState } from 'react'
import { GoogleOption } from '../../components/GuestControls'
import { SettingsLink } from '../../components/SettingsLink'
import { toast } from '../../components/Toast'
import type { Library } from '../../domain/library'
import { migrationError,saveProfileName,session } from '../../storage/account'
import { storageMessage } from '../../storage/guest'
import './profile.css'
import { ProfileUsage } from '../ai/Usage'

export function Avatar({name}:{name:string}){
  const words=name.trim().split(/\s+/)
  const initials=words.length>1?[words[0]!,words.at(-1)!]:words
  return <span className="profile-avatar" aria-hidden="true">
    {initials.map(word=>Array.from(word)[0]).join('').toUpperCase() || 'G'}
  </span>
}

type Props={data:Library;name:string;setName:(value:string)=>void;browse:(id:string)=>void}

export function Profile({data,name,setName,browse}:Props){
  const [editing,setEditing]=useState(false)
  const [draft,setDraft]=useState(name)
  const [saving,setSaving]=useState(false)
  const [foldersOpen,setFoldersOpen]=useState(false)
  const edit=useRef<HTMLButtonElement>(null)
  const {user}=session
  const active=data.resumes.filter(doc=>doc.deletedAt===null)
  const latest=active.reduce<typeof active[number]|undefined>((last,doc)=>
    !last || doc.updatedAt>last.updatedAt?doc:last,undefined)
  const date=(ms:number)=>new Date(ms).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
  function finish(){
    setEditing(false)
    requestAnimationFrame(()=>edit.current?.focus())
  }
  async function save(){
    if(saving || !draft.trim()) return
    setSaving(true)
    try {
      await saveProfileName(draft.trim())
      setName(draft.trim())
      finish()
      toast('success','Display name saved.')
    } catch(error){toast('error',storageMessage(error))}
    finally {setSaving(false)}
  }
  return <>
    <div className="profile-identity">
      <Avatar name={name}/>
      <div>
        <strong>{name}</strong>
        <small>{user?'Google account':'Guest · This browser only'}{user?.createdAt?' · Joined '+date(user.createdAt):''}</small>
      </div>
      {!editing && <button ref={edit} aria-label="Edit display name" title="Edit display name"
        onClick={()=>{setDraft(name);setEditing(true)}}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round">
          <path d="M15 5l4 4M4 16 17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1z"/>
        </svg>
      </button>}
    </div>
    {editing && <form onSubmit={e=>{e.preventDefault();void save()}} onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();if(!saving)finish()}
    }}>
      <label>Display name<input autoFocus required maxLength={100} value={draft} disabled={saving}
        onFocus={e=>e.target.select()} onChange={e=>setDraft(e.target.value)}/></label>
      <small>{user?'Used only in Retouch.':'Saved in this browser.'} Names on resumes stay the same.</small>
      <div className="profile-actions">
        <button type="button" disabled={saving} onClick={finish}>Cancel</button>
        <button className="primary" disabled={saving||!draft.trim()}>{saving?'Saving…':'Save name'}</button>
      </div>
    </form>}
    <div className="profile-counts">
      <button onClick={()=>browse('all')}><strong>{active.length}</strong>Resumes</button>
      <button aria-expanded={foldersOpen} aria-controls="profile-folders" onClick={()=>setFoldersOpen(!foldersOpen)}>
        <strong>{data.folders.length}</strong><span>Folders <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5"/>
        </svg></span>
      </button>
      <button onClick={()=>browse('trash')}><strong>{data.resumes.length-active.length}</strong>Trash</button>
      <div id="profile-folders" hidden={!foldersOpen}>
        {data.folders.map(folder=><button key={folder.id} onClick={()=>browse(folder.id)}>
          {folder.name}<small>{active.filter(r=>r.folder===folder.id).length}</small>
        </button>)}
        {!data.folders.length && <small>No folders yet.</small>}
      </div>
    </div>
    <ProfileUsage/>
    {latest && <a href={'/editor/'+latest.id} className="profile-recent">
      <span><small>Last edited · {date(latest.updatedAt)}</small><strong>{latest.title}</strong></span>
      <span aria-hidden="true">→</span>
    </a>}
    <div className="profile-links"><SettingsLink/><a href="/" className="text-link">Back to home page</a></div>
    <div className="profile-access">
      <p>{user?migrationError?'Guest transfer paused. Retry from My resumes.':'Sign in with this Google account on another device to open your resumes.':
        session.google?'Signing in moves this browser’s resumes and Trash to your Google-linked Retouch account.':
        'Resumes stay in this browser. Clearing site data removes them.'}</p>
      <GoogleOption/>
    </div>
  </>
}
