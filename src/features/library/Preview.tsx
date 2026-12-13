import { ReadOnlyPages } from '../../components/ResumeSheet'
import type { Resume } from '../../domain/resume'
import { SettingsLink } from '../../components/SettingsLink'
import './preview.css'

export function Preview({resume}: {resume?: Resume}) {
  return <div className="workspace preview">
    <header><a className="text-link" href="/resumes">← My resumes</a><SettingsLink/></header>
    {resume ? <main>
      <h1>{resume.title}</h1>
      <p>{resume.template} · {resume.deletedAt ? 'In Trash' : 'Saved on this device'} · Read-only preview</p>
      <div className="preview-page"><ReadOnlyPages resume={resume}/></div>
    </main> : <p role="alert">This resume isn’t available in this browser.</p>}
  </div>
}
