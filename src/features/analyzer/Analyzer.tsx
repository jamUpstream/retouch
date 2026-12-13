import {useEffect,useMemo,useRef,useState} from 'react'
import {BackLink} from '../../components/BackLink'
import {useConfirm} from '../../components/ConfirmAction'
import {toast} from '../../components/Toast'
import {analyze,findingTitle,type Finding} from '../../domain/analysis'
import type {Resume} from '../../domain/resume'
import {library,openResume,session} from '../../storage/account'
import {storageMessage} from '../../storage/guest'
import {ImportResume} from '../import/ImportResume'
import {ScanProgress,useScan} from './Scan'
import {locate,saveFixes} from './fixes'
import '../../styles/workspace.css'
import './analyzer.css'

const requested=new URLSearchParams(location.search).get('id')
function scoreKey(id:string){return 'retouch.score.v2.'+(session.user?.id??'guest')+'.'+id}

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
  const [step,setStep]=useState(1)
  const heading=useRef<HTMLHeadingElement>(null)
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
    setStep(3)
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
      setStep(2)
      setReport(undefined)
    }catch(err){setProblem(storageMessage(err))}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    window.scrollTo(0,0)
    heading.current?.focus({preventScroll:true})
  },[step,review.busy])
  const ai:Finding[]=(review.issues??[]).flatMap(issue=>{
    const row=report?.scanRows[issue.line-1]
    return row?[{section:row.section,field:row.name,node:row.node,advice:issue.advice,proposal:issue.proposal}]:[]
  })
  const keywords:Finding[] = report?.missing.length?[{section:'Skills',field:'Skills',
    advice:'Review missing terms and include only skills you have. '+report.missing.join(', ')}]:[]
  const findings=[...ai,...report?.findings??[],...keywords]
  const sections=new Map<Finding['section'],Finding[]>()
  for(const item of findings){
    const group=sections.get(item.section)??[]
    group.push(item)
    sections.set(item.section,group)
  }
  async function fix(first=findings[0],items:Finding[]=findings){
    if(!doc||busy||review.busy) return
    setBusy(true)
    try{
      if(upload){
        await library({type:'create',resume:doc})
        setUpload(false)
      }
      const queue=first?[first,...items.filter(f=>f!==first)]:[]
      saveFixes(doc.id,queue.map(f=>({...f,original:locate(doc,f).value})))
      location.assign('/editor/'+doc.id+(first?'?from=analyzer':''))
    }catch(err){toast('error',storageMessage(err));setBusy(false)}
  }
  const locked=busy||review.busy
  const title=step===1?'Choose your resume':step===2?'Match a job description':'Your resume report'
  return <main className="workspace analyzer">
    <header><BackLink href="/resumes">My resumes</BackLink><span>Retouch<span>.</span></span></header>
    {review.busy && report?<ScanProgress report={report} job={job} cancel={review.cancel} heading={heading}
      state={review.error?'local':review.issues?'ready':'waiting'}/>:<div className={'analysis-stage stage-'+step}>
      <div className="analysis-steps">
        <span>Resume analyzer · {step} of 3</span><progress aria-label="Analysis steps" value={step} max={3}/>
      </div>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      {step===1?<p>Choose a saved resume or upload one to review its content and structure.</p>:
        step===2?<p>Paste a listing for a keyword comparison, or leave it blank to scan your resume on its own.</p>:
        <p>{findings.length?findings.length+' suggested '+(findings.length===1?'edit':'edits')+' · Review each change before it goes on your resume.':'All basic checks passed. Review your details before sending.'}</p>}
      {step!==3?<section className="analysis-input" key={step}>
        {problem && <p role="alert">{problem}</p>}
        <fieldset disabled={locked}>
          {step===1?<>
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
            <ImportResume onReview={item=>{setStep(2);setDoc(item);setUpload(true);setProblem('');setReport(undefined)}}/>}

          {doc && <button className="primary" onClick={()=>setStep(2)}>Continue</button>}
          <small>Your file is read on this device. You can review the extracted text before scanning.</small>
          </>:<>
          <div className="chosen-resume"><strong>{doc?.title}</strong><button onClick={()=>setStep(1)}>Change</button></div>
          {draft && draft.localReview.length>0 && <details className="local-review">
            <summary>Writing and text checks · {draft.localReview.length} to review</summary>
            <small>Checked on this device. No AI credits used. {upload?'Fix now saves a new resume and opens the editor.':'Fix now opens the editor for review.'}</small>
            {draft.localReview.map((item,i)=><div key={i}>
              <strong>{findingTitle(item)}</strong>
              {doc && <blockquote>{locate(doc,item).value}</blockquote>}
              <p>{item.advice}</p>
              <button onClick={()=>fix(item,draft.localReview)}>Fix now</button>
            </div>)}
          </details>}
          <label>Job description (optional)
            <textarea rows={5} maxLength={4000} placeholder="Paste a job listing to compare keywords" value={job} onChange={e=>{setJob(e.target.value);setReport(undefined)}}/>
          </label>
          {draft && !reason && <>
            <small>Scanning calculates your score on this device and sends resume text and any job description to a third-party AI service. If both services fail, we restore your personal scan.</small>
            <details><summary>Review text before sending</summary><pre>{draft.source}{job.trim()?'\n\nJob description\n'+job:''}</pre></details>
          </>}
          {!report && reason && <small>{reason} This scan will run on your device only.</small>}
          <small>{review.allowance}</small>
          <div className="analysis-actions"><button onClick={()=>setStep(1)}>Back</button>
            <button className="primary" disabled={!doc} onClick={check}>Scan resume</button>
          </div>
          </>}
        </fieldset>
      </section>:report&&doc&&<>
        <div className="analysis-results">
          <section className="score-card">
            <div className="score-head">
              <div className="score-ring" style={{background:'conic-gradient(var(--primary) '+report.score+'%,var(--line) 0)'}}>
                <div><strong>{report.score}</strong><span>/ 100</span></div>
              </div>
              <div><h2>{report.score===100?'Checks passed':report.score>=85?'Strong':report.score>=65?'Fair':'Needs work'}</h2><p>Resume readiness</p>
                {previous!==undefined && <small>Previous score {previous}/100 · {report.score>previous?'+':''}{report.score-previous} points</small>}
              </div>
            </div>
            {report.groups.map(g=><div className="score-row" key={g.label}><span>{g.label}</span><progress max={g.total} value={g.passed} aria-label={g.label}/><span>{g.passed}/{g.total}</span></div>)}
            <small>Percentage of local checks passed. Each bullet counts toward measurable impact. AI advice and job keywords are separate. Hiring systems vary.</small>
            <button className="primary" disabled={locked} onClick={()=>fix()}>{findings.length?'Fix now':'Open editor'}</button>
            <small>{upload?'Saves a new resume and opens it in the editor.':'Opens this resume in the editor.'} You choose the changes.</small>
            {sections.size>0 && <nav className="review-index" aria-label="Suggestions by section">
              <strong>Review by section</strong>
              {[...sections].map(([section,items])=><a key={section} href={'#finding-'+findings.indexOf(items[0]!)}>
                {section}<span>{items.length}</span>
              </a>)}
            </nav>}
          </section>
          <div className="report-list">
          <div className="report-intro">
            <strong>{doc.title}</strong>
            <p>{findings.length?'Choose a suggestion to review the original wording and edit it before saving.':'Review your details and check your exported PDF before applying.'}</p>
          </div>
          {review.error && <section role="status"><h2>Basic results</h2><p>{review.error} Your score and basic checks are still available.</p></section>}
          {[{title:'AI review',items:ai},{title:'Suggested edits',items:report.findings}].map(group=>group.items.length>0&&
            <section key={group.title}><h2>{group.title}</h2>
              {group.items.map((f,i)=><div key={i} id={'finding-'+findings.indexOf(f)} tabIndex={-1} className="finding">
                <div><strong>{findingTitle(f)}</strong>
                  {f.node && locate(doc,f).value && <blockquote>{locate(doc,f).value}</blockquote>}
                  <p>{f.advice}</p>
                </div>
                <button disabled={locked} onClick={()=>fix(f)}>Fix now</button>
              </div>)}
            </section>)}
          {review.issues?.length===0 && <section><h2>AI review</h2><p>No additional suggestions.</p></section>}
          {job.trim() && <section id={keywords.length?'finding-'+(findings.length-1):undefined} tabIndex={-1} className="keyword-review"><h2>Job keywords</h2>
            <p>{report.keywords.length? (report.keywords.length-report.missing.length)+' of '+report.keywords.length+' terms found in your resume.':'Add more detail to compare terms.'}</p>
            {!!report.missing.length && <><strong>Missing terms</strong><div className="keyword-list">{report.missing.map(word=><span key={word}>{word}</span>)}</div>
              <small>Only include skills you actually have. Keyword overlap is separate from your score.</small>
              <button disabled={locked} onClick={()=>fix(keywords[0])}>Review skills</button></>}
          </section>}

          </div>
        </div>
        <div className="analysis-actions"><button disabled={locked} onClick={()=>{setReport(undefined);setStep(2)}}>Back</button><small>{review.allowance}</small></div>
      </>}
    </div>}
  </main>
}
