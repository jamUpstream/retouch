import { useEffect, useState } from 'react'
import { toast } from '../../components/Toast'
import { BackLink } from '../../components/BackLink'
import { interfaceSizes, sizeLabels, preferences, zoomLevels, type Preferences } from '../../storage/preferences'
import { templates } from '../../domain/templates'
import '../../styles/workspace.css'
import './settings.css'
import {PolicyLinks} from '../../components/PrivacyNotice'

export default function Settings() {
  const [values,setValues] = useState(preferences)
  const from = new URLSearchParams(location.search).get('from') ?? ''
  const editor = /^\/editor\/[a-f0-9-]+\/?$/i.test(from)
  const start = /^\/start\/?(\?.*)?$/.test(from)
  const back = editor || start || from==='/' ? from : '/resumes'
  useEffect(()=>{document.title='Settings · Retouch'},[])
  function set<K extends keyof Preferences>(key:K,value:Preferences[K]) {
    try {
      localStorage.setItem('retouch.'+key,String(value))
      setValues(old=>({...old,[key]:value}))
      window.dispatchEvent(new Event('retouch-preferences'))
      toast('success','Settings saved.')
    } catch { toast('error','Could not save. Check your browser’s storage settings.') }
  }
  return <div className="workspace preferences">
    <header><BackLink href={back}>{editor?'Back to editor':start?'Back to setup':back==='/'?'Back to home':'My resumes'}</BackLink></header>
    <main>
      <h1>Settings</h1>
      <p>These preferences apply to this browser.</p>
      <section>
        <h2>Appearance</h2>
        <div className="pref-group">
          <div className="pref-row">
            <div><strong>Theme</strong><p>System follows your device.</p></div>
            <div className="theme-picker" role="group" aria-label="Theme">
              {(['light','dark','system'] as const).map(theme=><button key={theme} aria-pressed={values.theme===theme}
                onClick={()=>set('theme',theme)}>{theme[0]!.toUpperCase()+theme.slice(1)}</button>)}
            </div>
          </div>
          <label className="pref-row">
            <span><strong>Interface size</strong><small>Adjust text and spacing across Retouch. Your resume stays the same size.</small></span>
            <select aria-label="Interface size" value={values.interfaceSize} onChange={e=>set('interfaceSize',e.target.value as Preferences['interfaceSize'])}>
              {interfaceSizes.map(size=><option key={size} value={size}>{sizeLabels[size]}</option>)}
            </select>
          </label>
          <label className="pref-row">
            <span><strong>Reduce motion</strong><small>Skip animations and smooth scrolling. Your device’s reduced motion setting always takes priority.</small></span>
            <input type="checkbox" role="switch" aria-label="Reduce motion" checked={values.reducedMotion} onChange={e=>set('reducedMotion',e.target.checked)}/>
          </label>
        </div>
      </section>
      <section>
        <h2>Resume defaults</h2>
        <div className="pref-group">
          <label className="pref-row"><span><strong>Default template</strong><small>Used for new resumes unless you pick another look.</small></span>
            <select aria-label="Default template" value={values.template} onChange={e=>set('template',e.target.value as Preferences['template'])}>
              {templates.map(t=><option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="pref-row"><span><strong>Starting zoom</strong><small>Controls the editor preview only.</small></span>
            <select aria-label="Starting zoom" value={values.zoom} onChange={e=>set('zoom',Number(e.target.value))}>
              {zoomLevels.map(z=><option key={z} value={z}>{z}%</option>)}
            </select>
          </label>
        </div>
      </section>
      <section>
        <h2>Privacy</h2>
        <div className="policy-links"><PolicyLinks/></div>
      </section>
    </main>
  </div>
}
