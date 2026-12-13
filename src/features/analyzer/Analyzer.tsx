import {useEffect,useMemo,useRef,useState} from 'react'
import {BackLink} from '../../components/BackLink'
import {useConfirm} from '../../components/ConfirmAction'
import {toast} from '../../components/Toast'
import {analyze,type Finding} from '../../domain/analysis'
import type {Resume} from '../../domain/resume'
import {library,openResume,session} from '../../storage/account'
import {storageMessage} from '../../storage/guest'
import {ImportResume} from '../import/ImportResume'
import {ScanResults,useScan} from './Scan'
import '../../styles/workspace.css'
import './analyzer.css'

const requested=new URLSearchParams(location.search).get('id')
function scoreKey(id:string){return 'retouch.score.'+(session.user?.id??'guest')+'.'+id}

export default function Analyzer(){
  const [saved,setSaved]=useState<Resume[]>([])
  const [doc,setDoc]=useState<Resume>()
  const [upload,setUpload]=useState(false)
  const [job,setJob]=useState('')
  const [busy,setBusy]=useState(true)
  const [problem,setProblem]=useState('')
  const [report,setReport]=useState<ReturnType<typeof analyze>>()
  const [previous,setPrevious]=useState<number>()
  const review=useScan()
  const draft=useMemo(()=>doc&&analyze(doc,job),[doc,job])
  const reason=draft&&review.unavailable(draft)
  const results=useRef<HTMLDivElement>(null)
  const confirm=useConfirm()
  useEffect(()=>{
    document.title='Resume analyzer · Retouch'
    let live=true
    library().then(data=>{
      if(!live) return
      const choices=data.resumes.filter(r=>r.deletedAt===null)
      setSaved(choices)
      if(requested && choices.some(r=>r.id===requested)) return select(requested)
      if(requested) setProblem('That resume is unavailable. Choose another resume below.')
      setBusy(false)
    }).catch(err=>{if(live){setProblem(storageMessage(err));setBusy(false)}})
    return ()=>{live=false}
  },[])
  function check(){
    if(!doc||!draft||busy||review.busy) return
    setReport(draft)
    void review.scan(draft,job)
    setPrevious(undefined)
    try{
      const last=sessionStorage.getItem(scoreKey(doc.id))
      if(last!==null) setPrevious(Number(last))
      sessionStorage.setItem(scoreKey(doc.id),String(draft.score))
    }catch{ /* Score history is optional. */ }
  }
  async function select(id:string){
    setBusy(true)
    setProblem('')
    try{
      const {doc:item}=await openResume(id)
      if(!item||item.deletedAt!==null) throw Error('Choose an active resume.')
      setUpload(false)
      setDoc(item)
      setReport(undefined)
    }catch(err){setProblem(storageMessage(err))}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    if(report && matchMedia('(max-width:800px)').matches) results.current?.focus()
  },[report])
  async function fix(finding?:Finding){
    if(!doc||busy) return
    setBusy(true)
    try{
      if(upload){
        await library({type:'create',resume:doc})
        setUpload(false)
      }
      const params=new URLSearchParams({from:'analyzer'})
      if(finding){
        params.set('section',finding.section)
        if(finding.node) params.set('node',finding.node)
        try{sessionStorage.setItem('retouch.fix.'+doc.id,finding.advice)}catch{ /* The section still opens. */ }
      }
      location.assign('/editor/'+doc.id+'?'+params)
    }catch(err){toast('error',storageMessage(err));setBusy(false)}
  }
  const locked=busy||review.busy
  return <main className="workspace analyzer">
    <header><BackLink href="/resumes">My resumes</BackLink><span>Retouch<span>.</span></span></header>
    <h1>Resume analyzer</h1>
    <p>Check your resume for common ATS issues and see what to improve.</p>
    <div className="analysis-grid">
      <section className="analysis-input">
        <h2>Your resume</h2>
        {problem && <p role="alert">{problem}</p>}
        <fieldset disabled={locked}>
          {saved.length>0 && <label>Saved resumes
            <select value={upload?'':doc?.id??''} onChange={e=>{
              const id=e.target.value
              if(upload) confirm({title:'Switch resumes?',description:'Your unsaved upload and review edits will be discarded.',action:'Switch resume',onConfirm:()=>void select(id)})
              else void select(id)
            }}>
              <option disabled value="">Select a resume</option>
              {saved.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>}
          {upload && doc?<div className="uploaded"><strong>{doc.title}</strong><small>Reviewed upload · Not saved yet</small>
            <button onClick={()=>confirm({title:'Remove this upload?',description:'Your review edits will be discarded. The original file will stay on your device.',action:'Remove upload',onConfirm:()=>{setDoc(undefined);setReport(undefined);setUpload(false)}})}>Remove upload</button></div>:
            <ImportResume onReview={item=>{setDoc(item);setUpload(true);setProblem('');setReport(undefined)}}/>}
          <label>Job description (optional)
            <textarea rows={5} maxLength={4000} placeholder="Paste a job listing to compare keywords" value={job} onChange={e=>{setJob(e.target.value);setReport(undefined)}}/>
          </label>
          {(!report||review.error) && draft && !reason && <>
            <small>Scanning calculates your score on this device and sends resume text and any job description to a third-party AI service. Each attempt uses one AI scan.</small>
            <details><summary>Review text before sending</summary><pre>{draft.source}{job.trim()?'\n\nJob description\n'+job:''}</pre></details>
          </>}
          {!report && reason && <small>{reason} This scan will run on your device only.</small>}
          {(!report||(review.error&&!reason)||review.busy) && <button className="primary" disabled={!doc} onClick={check}>{busy?'Loading…':review.busy?'Scanning…':'Scan resume'}</button>}
          <small>{review.allowance}</small>
        </fieldset>
      </section>
      <div className="analysis-results" ref={results} tabIndex={-1}>
        {!report||!doc?<section className="analysis-intro">
          <h2>What we check</h2>
          {[['Structure','Contact details and recognizable resume sections.'],['Writing','Repetitive language, long bullets and evidence of results.'],['Job fit','Terms from the job listing that appear in your resume.']].map(([title,detail])=>
            <div key={title}><strong>{title}</strong><p>{detail}</p></div>)}
          <small>One scan includes your score and AI feedback. Basic checks stay free and unlimited when AI is unavailable.</small>
        </section>:<>
          <section className="score-card">
            {review.busy && <div className="ai-working" role="status"><div role="progressbar" aria-label="Scanning resume"/>Your score is ready. AI is reviewing your wording and experience…</div>}
            <div className="score-head">
              <div className="score-ring" style={{background:'conic-gradient(var(--primary) '+report.score+'%,var(--line) 0)'}}>
                <div><strong>{report.score}</strong><span>/ 100</span></div>
              </div>
              <div><h2>{doc.title}</h2><p>Estimated ATS readiness</p>
                {previous!==undefined && <small>Previous score {previous}/100 · {report.score>previous?'+':''}{report.score-previous} points</small>}
              </div>
            </div>
            {report.groups.map(g=><div className="score-row" key={g.label}><span>{g.label}</span><progress max={g.total} value={g.passed} aria-label={g.label}/><span>{g.passed}/{g.total}</span></div>)}
            <small>Based on the checks above. Actual ATS results vary. Uploads are scored on extracted content, so original file formatting isn’t assessed.</small>
            <button className="primary" disabled={locked} onClick={()=>fix(report.findings[0])}>Fix now</button>
            <small>{upload?'Saves a new resume and opens it in the editor.':'Opens this resume in the editor.'} You choose the changes.</small>
          </section>
          <ScanResults report={report} review={review} fix={fix}/>
          {job.trim() && <section><h2>Job keywords</h2>
            <p>{report.keywords.length? (report.keywords.length-report.missing.length)+' of '+report.keywords.length+' terms found in your resume.':'Add more detail to compare terms.'}</p>
            {!!report.missing.length && <><strong>Missing terms</strong><div className="keyword-list">{report.missing.map(word=><span key={word}>{word}</span>)}</div>
              <small>Only include skills you actually have. Keyword overlap is separate from your score.</small>
              <button disabled={locked} onClick={()=>fix({section:'Skills',advice:'Add relevant skills you can support with examples.'})}>Review skills</button></>}
          </section>}
          <section><h2>Suggested edits</h2>
            {!report.findings.length && <p>All basic checks passed. Review the details for accuracy before sending.</p>}
            {report.findings.map(f=><div key={f.advice} className="finding">
              <div><strong>{f.section}</strong><p>{f.advice}</p></div>
              <button disabled={locked} onClick={()=>fix(f)}>Fix now</button>
            </div>)}
          </section>
        </>}
      </div>
    </div>
  </main>
}
