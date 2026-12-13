import { ImportResume } from '../import/ImportResume'
import { TemplatePreview } from '../../components/TemplatePreview'
import { useEffect, useRef, useState } from 'react'
import { SettingsLink } from '../../components/SettingsLink'
import { toast } from '../../components/Toast'
import { openCreatedResume } from '../editor/openCreatedResume'
import { preferences } from '../../storage/preferences'
import { GoogleOption } from '../../components/GuestControls'
import { createResume, levels, type Resume } from '../../domain/resume'
import { layouts, selectedTemplate, templates } from '../../domain/templates'
import { storageMessage } from '../../storage/guest'
import { library,session,authResult } from '../../storage/account'
import '../../styles/workspace.css'
import './onboarding.css'

const titles = ['Save your work, your way', 'What job are you going for?', 'Where are you right now?',
  'How do you want to start?', 'Pick a look', 'Your page is ready']
const hints = ['Signing in is optional. You can use Retouch without an account.',
  'Choose an example or enter a job title.', 'This changes which sections come first.',
  'Choose a starting point for your resume.', 'Each layout keeps your text in a single reading column.']
const starts = ['Import my old resume','Talk it out','Start blank']

export default function Onboarding() {
  const [draft]=useState(()=>{
    if(!authResult) return
    try {return JSON.parse(sessionStorage.getItem('retouch.setup')??'null') as {
      target:string;level:Resume['level'];start:string;talk:string;template:Resume['template'];reviewed?:Resume
    }|null} catch {return}
  })
  useEffect(()=>{if(draft) sessionStorage.removeItem('retouch.setup')},[draft])
  const [step, go] = useState(session.user?1:0)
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
  useEffect(() => {
    document.title = titles[step] + ' · Retouch'
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0,0)
  }, [step])
  async function next() {
    if (saving) return
    if (!ready) { go(step + 1); return }
    setSaving(true)
    try {
      const folder = new URLSearchParams(location.search).get('folder')
      const resume = imported ? {...imported,target:target.trim(),level,template,folder,updatedAt:Date.now()} :
        createResume({target,level,template,talk: start === 'Talk it out' ? talk : ''}, folder)
      await library({type:'create',resume})
      openCreatedResume(resume.id,'create')
    } catch (err) {
      setSaving(false)
      toast('error',storageMessage(err))
    }
  }
  const disabled = step === 3 && ((start === 'Import my old resume' && !reviewed) || (start === 'Talk it out' && !talk.trim()))
  return <div className="workspace setup">
    <header>
      <a className="brand" href="/">Retouch<span>.</span></a>
      {step===0 && <SettingsLink/>}
      <a href="/resumes">Skip</a>
    </header>
    <progress max={5} value={ready ? 5 : step + .25} aria-label="Setup progress"/>
    <form onSubmit={e => {e.preventDefault(); if(!disabled) void next()}}>
      <main key={step}>
        <h1 tabIndex={-1} ref={heading}>{titles[step]}</h1>
        <p>{ready ? [imported?.title || target.trim() || 'Untitled resume', level, template + ' layout'].filter(Boolean).join(' · ') : hints[step]}</p>
        {step === 0 && <>
          <GoogleOption before={()=>sessionStorage.setItem('retouch.setup',JSON.stringify({target,level,start,talk,template,reviewed}))}/>
          <button className="primary">Continue without an account</button>
          <small>{session.google?'Guests save on this device. Signing in moves this browser’s resumes and Trash to your account.':'Guest resumes stay in this browser on this device.'}</small>
          <a className="text-link" href="/resumes">My resumes</a>
        </>}
        {step === 1 && <>
          <input aria-label="Target job" maxLength={100} placeholder="e.g. Social media manager"
            value={target} onChange={e => setTarget(e.target.value)}/>
          <div className="examples">{['Marketing associate','Virtual assistant','Software developer'].map(job =>
            <button type="button" key={job} aria-pressed={target === job} onClick={() => setTarget(job)}>{job}</button>)}</div>
        </>}
        {step === 2 && <div className="choices">{levels.map(option =>
          <button key={option} type="button" aria-pressed={level === option} onClick={() => setLevel(option)}>{option}</button>)}</div>}
        {step === 3 && <>
          <div className="choices">{starts.map(option =>
            <button key={option} type="button" aria-pressed={start === option} onClick={() => setStart(option)}>{option}</button>)}</div>
          {start === 'Talk it out' && <>
            <textarea maxLength={20000} aria-label="Tell us about your last job" placeholder="Tell it like you would tell a friend"
              value={talk} onChange={e => setTalk(e.target.value)}/>
            <small>Your words go into Experience as written. AI suggestions are coming later.</small>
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
        {ready && <small>Opening your resume saves it to {session.user?'your account':'this browser'}.</small>}
      </main>
      {step > 0 && <div className="steps">
        <button type="button" disabled={saving} onClick={() => session.user && step===1?location.assign('/resumes'):go(step - 1)}>Back</button>
        <button className="primary" disabled={disabled || saving}>{saving ? 'Saving…' : ready ? 'Open my resume' : 'Next'}</button>
      </div>}
    </form>
  </div>
}
