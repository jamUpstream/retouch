import { useEffect,useMemo,useRef,useState } from 'react'
import { toast } from '../../components/Toast'
import type { Resume } from '../../domain/resume'
import { plainText } from '../../layout/content'
import { browserMeasure,paginate,type Row } from '../../layout/pages'
import { atsFindings,compareText,exportCopy } from '../../domain/ats'

export function ExportDialog({doc,pages,close,preview,nameButton}:{
  doc:Resume;pages?:Row[][];close:()=>void;preview:()=>void;nameButton:React.ReactNode
}) {
  const dialog=useRef<HTMLDialogElement>(null)
  const [format,setFormat]=useState('PDF')
  const [busy,setBusy]=useState(false)
  const [safe,setSafe]=useState(false)
  const [fixKpi,setFixKpi]=useState(false)
  const [review,setReview]=useState<{file?:Blob;text:string;warning?:string}>()
  const issues=useMemo(()=>atsFindings(doc),[doc])
  const copy=useMemo(()=>exportCopy(doc,safe,fixKpi),[doc,safe,fixKpi])
  const outputPages=useMemo(()=>pages && copy!==doc?paginate(copy,browserMeasure()):pages,[pages,copy,doc])
  useEffect(()=>setReview(undefined),[format,copy])
  useEffect(()=>{dialog.current?.showModal()},[])
  const empty=!plainText(doc).trim()
  async function prepare(download:boolean) {
    setBusy(true)
    try {
      let file=review?.file
      if(format==='PDF' && !file){
        file=await (await import('../../export/pdf')).pdf(copy,outputPages!)
        let text='',warning
        try{
          const {pdfText}=await import('../../import/pdf')
          text=await pdfText(new Uint8Array(await file.arrayBuffer()),new AbortController().signal,true)
          warning=compareText(plainText(copy,true),text)
        }catch{
          warning='Could not verify this PDF. Check the downloaded text before applying.'
        }
        if(!download || warning){setReview({file,text,warning});return}
      }
      if(!download){setReview({text:plainText(copy)});return}
      file??=format==='DOCX'?await (await import('../../export/word')).word(copy):
        new Blob([plainText(copy)],{type:'text/plain;charset=utf-8'})
      const link=document.createElement('a')
      link.download=doc.title.replace(/[<>:"/\\|?*]/g,'-')+'.'+format.toLowerCase()
      link.href=URL.createObjectURL(file)
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      dialog.current?.close()
      toast('success',format+' download started.'+(format==='PDF'&&!review?.warning?' PDF text verified.':''))
    } catch(err) {
      toast('error',err instanceof Error?err.message:'Download failed. Please try again.')
    } finally {setBusy(false)}
  }
  return <dialog className="export-dialog" ref={dialog} aria-labelledby="export-title" onCancel={e=>{if(busy)e.preventDefault()}} onClose={close}>
    <div><h2 id="export-title">Export resume</h2><button className="dialog-close" disabled={busy} aria-label="Close" onClick={close}>×</button></div>
    <fieldset disabled={busy} className="export-name">{nameButton}</fieldset>
    <div className="segments">
      {['PDF','DOCX','TXT'].map(f=><button key={f} disabled={busy} aria-pressed={format===f} onClick={()=>setFormat(f)}>{f}</button>)}
    </div>
    <p>{empty?'Add some visible text to your resume first.':format==='PDF'?
      outputPages?'Selectable text · '+doc.style.paperSize+' · '+outputPages.length+(outputPages.length===1?' page':' pages'):'PDF needs the bundled fonts. Check your connection and reload.':
      format==='DOCX'?doc.style.paperSize+' · Editable in Word. Fonts and page breaks may vary by device.':'Plain UTF-8 text in reading order, without visual styling.'}</p>
    {format==='PDF' && doc.style.font==='Arimo' && <small>Arimo is embedded in place of Arial.</small>}
    <section className="export-checks">
      <label><input type="checkbox" checked={safe} disabled={busy} onChange={e=>setSafe(e.target.checked)}/>ATS Safe</label>
      <small>{format==='TXT'?'Use plain date hyphens':'Left-align body text and use plain date hyphens'} in this download only.</small>
      {issues.some(i=>i.kind==='kpi') && <label><input type="checkbox" checked={fixKpi} disabled={busy} onChange={e=>setFixKpi(e.target.checked)}/>Replace lookalike letters with Latin KPI</label>}
      {issues.filter(i=>i.kind==='mixed'||(!safe&&i.kind==='date')).map(i=>
        <small key={i.node+i.kind}><strong>{i.field}</strong> · {i.advice}</small>)}
      {format==='PDF' && <small>We check PDF text on this device before download.</small>}
      <button disabled={busy||empty||(format==='PDF'&&!outputPages?.length)}
        onClick={()=>review?setReview(undefined):void prepare(false)}>
        {review?'Hide text':format==='PDF'?'Check PDF text':'Preview text'}
      </button>
      {busy && <small role="status">{format==='PDF'?'Preparing and checking PDF text…':'Preparing your file…'}</small>}
      {review && <section aria-live="polite">
        {review.warning?<p role="alert">{review.warning}</p>:format==='PDF'?<>
          <strong className="pdf-verified">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>
            </svg>PDF text verified
          </strong>
          <small>PDF text matches in reading order</small>
        </>:<strong>Resume text in reading order</strong>}
        {review.text && <pre tabIndex={0}>{review.text}</pre>}
      </section>}
    </section>
    <div>
      <button disabled={busy || !pages?.length} onClick={preview}>{copy===doc?'View pages':'View original'}</button>
      <button className="primary" disabled={busy || empty || (format==='PDF'&&!outputPages?.length)} onClick={()=>void prepare(true)}>{busy?'Preparing…':review?.warning?'Download anyway':'Download '+format}</button>
    </div>
  </dialog>
}

