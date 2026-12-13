import { useEffect,useRef,useState } from 'react'
import { toast } from '../../components/Toast'
import type { Resume } from '../../domain/resume'
import { plainText } from '../../layout/content'
import type { Row } from '../../layout/pages'

export function ExportDialog({doc,pages,close,preview,nameButton}:{
  doc:Resume;pages?:Row[][];close:()=>void;preview:()=>void;nameButton:React.ReactNode
}) {
  const dialog=useRef<HTMLDialogElement>(null)
  const [format,setFormat]=useState('PDF')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{dialog.current?.showModal()},[])
  const empty=!plainText(doc).trim()
  async function download() {
    setBusy(true)
    try {
      const file=format==='PDF'?await (await import('../../export/pdf')).pdf(doc,pages!):
        format==='DOCX'?await (await import('../../export/word')).word(doc):
        new Blob([plainText(doc)],{type:'text/plain;charset=utf-8'})
      const link=document.createElement('a')
      link.download=doc.title.replace(/[<>:"/\\|?*]/g,'-')+'.'+format.toLowerCase()
      link.href=URL.createObjectURL(file)
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      dialog.current?.close()
      toast('success',format+' download started.')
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
      pages?'Selectable text · '+doc.style.paperSize+' · '+pages.length+(pages.length===1?' page':' pages'):'PDF needs the bundled fonts. Check your connection and reload.':
      format==='DOCX'?doc.style.paperSize+' · Editable in Word. Fonts and page breaks may vary by device.':'Plain UTF-8 text in reading order, without visual styling.'}</p>
    {format==='PDF' && doc.style.font==='Arimo' && <small>Arimo is embedded in place of Arial.</small>}
    <div>
      <button disabled={busy || !pages?.length} onClick={preview}>View pages</button>
      <button className="primary" disabled={busy || empty || (format==='PDF'&&!pages?.length)} onClick={()=>void download()}>{busy?'Preparing…':'Download '+format}</button>
    </div>
  </dialog>
}

