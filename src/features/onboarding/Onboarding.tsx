import { ImportResume } from '../import/ImportResume'
import { Suggest } from '../ai/Suggest'
import { TemplatePreview } from '../../components/TemplatePreview'
import { useEffect, useRef, useState } from 'react'
import { SettingsLink } from '../../components/SettingsLink'
import { toast } from '../../components/Toast'
import { openCreatedResume } from '../editor/openCreatedResume'
import { preferences } from '../../storage/preferences'
import { GoogleOption } from '../../components/GuestControls'
import { createResume, levels, type Resume } from '../../domain/resume'
import { layouts, selectedTemplate, templates } from '../../domain/templates'
import { Skeleton } from '../../components/Skeleton'
import { useConfirm } from '../../components/ConfirmAction'
import { localTransaction,storageMessage } from '../../storage/guest'
import { library,session,authResult,profileName } from '../../storage/account'
import '../../styles/workspace.css'
import './onboarding.css'

const titles = ['Build your first resume','What role are you aiming for?','Where are you in your career?',
  'How would you like to start?','Choose a layout','Ready to edit']
const hints = ['Sign in to work across devices, or save in this browser.',
  'Enter a job title or choose an example. You can change it later.', 'We’ll put your most relevant sections first.',
  'You can edit every line on the page.', 'All layouts use a single reading column. You can switch anytime.']
const starts = ['Import my old resume','Talk it out','Start blank']
const descriptions = [
  ['Lead with education and skills.','Put your work experience first.','Highlight skills that transfer to your next role.'],
  ['Review a PDF, DOCX or TXT file.','Describe your last job in your own words.','Fill in the sections yourself.']
]
const icons=[
  ['M2 9l10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 9v6','M3 7h18v13H3zM8 7V4h8v3M3 11q9 5 18 0M12 12v3','M3 18h4c6 0 4-12 10-12h4m-3-3 3 3-3 3M3 6h4l2 2m6 8 2 2h4m-3-3 3 3-3 3'],
  ['M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6','M4 4h16v13H9l-5 4zM8 9h8M8 13h5','M5 3h10l4 4v14H5zM14 3v5h5']
]
const params=new URLSearchParams(location.search)
const signIn=params.get('intent')==='signin'

export default function Onboarding() {
  const [returning,setReturning]=useState<boolean|undefined>(session.user?true:signIn||authResult?false:undefined)
  useEffect(()=>{
    if(returning!==undefined) return
    localTransaction(async store=>Boolean((await store.get('library'))?.resumes?.length))
      .then(setReturning).catch(()=>setReturning(false))
  },[returning])
  return returning===undefined?<Skeleton/>:<Setup returning={returning}/>
}

function Setup({returning}:{returning:boolean}) {
  const confirm=useConfirm()
  const [draft]=useState(()=>{
    if(!authResult) return
    try {return JSON.parse(sessionStorage.getItem('retouch.setup')??'null') as {
      target:string;level:Resume['level'];start:string;talk:string;template:Resume['template'];reviewed?:Resume
    }|null} catch {return}
  })
  useEffect(()=>{if(draft) sessionStorage.removeItem('retouch.setup')},[draft])
  const [step, go] = useState(returning?1:0)
  const [target, setTarget] = useState(draft?.target??'')
  const [level, setLevel] = useState<Resume['level']>(draft?.level??null)
  const [start, setStart] = useState(draft?.start??'')
  const [talk, setTalk] = useState(draft?.talk??'')
  const [template, setTemplate] = useState(() => draft?.template??selectedTemplate(location.search, preferences().template))
  const [saving, setSaving] = useState(false)
  const [reviewed,setReviewed]=useState<Resume|undefined>(draft?.reviewed)
  const imported=start==='Import my old resume'?reviewed:undefined
  const heading = useRef<HTMLHeadingElement>(null)
  const ready = step === 5
  const title=signIn && !step?'Welcome back':titles[step]
  const options=step===2?levels:starts
  const name=profileName()
  useEffect(() => {
    document.title = title + ' · Retouch'
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0,0)
  }, [step,title])
  async function create(blank=false) {
    if (saving) return
    setSaving(true)
    try {
      const folder=params.get('folder')
      const resume = blank ? createResume({target:'',level:null,template,talk:''},folder) :
        imported ? {...imported,target:target.trim(),level,template,folder,updatedAt:Date.now()} :
        createResume({target,level,template,talk: start === 'Talk it out' ? talk : ''}, folder)
      await library({type:'create',resume})
      openCreatedResume(resume.id,'create')
    } catch (err) {
      setSaving(false)
      toast('error',storageMessage(err))
    }
  }
  function skip(){
    if(reviewed || talk.trim()) return confirm({
      title:'Open a blank resume?',description:'Your import or notes from this setup will be discarded. Your saved resumes won’t change.',
      action:'Open blank resume',onConfirm:()=>void create(true)
    })
    void create(true)
  }
  const disabled = step === 3 && ((start === 'Import my old resume' && !reviewed) || (start === 'Talk it out' && !talk.trim()))
  return <div className="workspace setup">
    <header>
      <a className="brand" href="/">Retouch<span>.</span></a>
      <a className="setup-library" href="/resumes">My resumes</a>
      {step===0 && <SettingsLink/>}
      <button type="button" className="skip" disabled={saving} title="Open a blank resume" onClick={skip}>Skip</button>
    </header>
    <form className={step===4?'layout-step':step===0?'welcome-step':''} onSubmit={e => {
      e.preventDefault()
      if(disabled || saving) return
      if(ready) void create()
      else go(step+1)
    }}>
      <main key={step}>
        {step===0?<div className="welcome-paper" aria-hidden="true"><i/><i/><i/><i/><i/></div>:
          <div className="setup-progress">
            <span>Step {step} of 5</span>
            <progress max={5} value={step} aria-label="Setup progress"/>
          </div>}
        <div className="setup-intro">
          {returning && step===1 && <strong>{name==='Guest'?'Welcome back':'Welcome back, '+name}</strong>}
          <h1 tabIndex={-1} ref={heading}>{title}</h1>
          {!ready && <p>{!step && signIn?'Sign in with Google to open your saved resumes.':hints[step]}</p>}
        </div>
        {step === 0 && <>
          {!signIn && <button className="primary">Continue without an account</button>}
          <GoogleOption before={()=>sessionStorage.setItem('retouch.setup',JSON.stringify({target,level,start,talk,template,reviewed}))}/>
          {signIn && <button>Continue without an account</button>}
          <small>{session.google?'Guests save on this device. Signing in moves this browser’s resumes and Trash to your account.':'Guest resumes stay in this browser on this device.'}</small>
        </>}
        {step === 1 && <>
          <input aria-label="Target job" maxLength={100} placeholder="e.g. Social media manager"
            value={target} onChange={e => setTarget(e.target.value)}/>
          <div className="examples">{['Marketing associate','Virtual assistant','Software developer'].map(job =>
            <button type="button" key={job} aria-pressed={target === job} onClick={() => setTarget(job)}>{job}</button>)}</div>
        </>}
        {(step===2 || step===3) && <div className="choices">{options.map((option,i)=>
          <button key={option} aria-label={option} type="button" aria-pressed={(step===2?level:start)===option}
            onClick={()=>step===2?setLevel(levels[i]!):setStart(option)}>
            <svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[step-2]![i]}/></svg>
            <span>{option}<small>{descriptions[step-2]![i]}</small></span>
            <i aria-hidden="true"/>
          </button>)}</div>}
        {step === 3 && <>
          {start === 'Talk it out' && <>
            <textarea maxLength={20000} aria-label="Tell us about your last job" placeholder="Tell it like you would tell a friend"
              value={talk} onChange={e => setTalk(e.target.value)}/>
            <small>Each line becomes a separate Experience bullet.</small>
            <Suggest task="talk" source={talk} accept={setTalk}/>
          </>}
          {start === 'Import my old resume' && <>
            <ImportResume reviewed={reviewed} template={template} onReview={setReviewed}/>
            <small>Review your text first. Nothing is saved until you open your resume.</small>
          </>}
        </>}
        {step === 4 && <><div className="looks">{templates.map(name =>
          <button key={name} type="button" title={layouts[name].description} aria-pressed={template === name} onClick={() => setTemplate(name)}>
            <TemplatePreview template={name} resume={imported}/>{name}
          </button>)}</div>
          <small aria-live="polite">{layouts[template].description}</small></>}
        {ready && <>
          <dl className="setup-review">
            <div><dt>Resume</dt><dd>{imported?.title || target.trim() || 'Untitled resume'}</dd></div>
            {level && <div><dt>Experience</dt><dd>{level}</dd></div>}
            <div><dt>Layout</dt><dd>{template}</dd></div>
            <div><dt>Save to</dt><dd>{session.user?session.user.name:'This browser'}</dd></div>
          </dl>
          <small>You can change the layout and content in the editor.</small>
        </>}
      </main>
      {step > 0 && <div className="steps">
        <button type="button" disabled={saving} onClick={() => returning && step===1?location.assign('/resumes'):go(step - 1)}>Back</button>
        <button className="primary" disabled={disabled || saving}>{saving ? 'Saving…' : ready ? 'Open my resume' : 'Next'}</button>
      </div>}
    </form>
  </div>
}
