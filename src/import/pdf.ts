import { getDocument,GlobalWorkerOptions } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ImportError,maxText } from './read'

GlobalWorkerOptions.workerSrc=worker

export async function pdfText(bytes:Uint8Array,signal:AbortSignal,verifyExport=false) {
  signal.throwIfAborted()
  const task=getDocument({data:bytes,useWorkerFetch:false,useWasm:false,stopAtErrors:true,disableFontFace:true})
  const abort=()=>void task.destroy()
  signal.addEventListener('abort',abort,{once:true})
  try {
    const pdf=await task.promise
    if(pdf.numPages>100) throw new ImportError('Choose a PDF with 100 pages or fewer.')
    let text=''
    for(let i=1;i<=pdf.numPages;i++) {
      const page=await pdf.getPage(i)
      const content=await page.getTextContent()
      if(verifyExport){
        // Preserve PDF.js reading order and explicit spaces without import layout heuristics.
        for(const item of content.items) if('str' in item) text+=item.str+(item.hasEOL?'\n':'')
        text+='\n'
        page.cleanup()
        continue
      }
      let y:number|undefined
      let end=0
      for(const item of content.items) {
        if(!('str' in item)) continue
        const x=item.transform[4]
        const top=item.transform[5]
        if(!item.str.trim()) {
          if(item.hasEOL && y!==undefined) {text+='\n';y=undefined}
          continue
        }
        // A wide gap on a baseline separates a sidebar heading from its body.
        if(y!==undefined && (Math.abs(top-y)>Math.max(2,item.height*.4) || x-end>Math.max(36,item.height*3))) text+='\n'
        else if(y!==undefined && x-end>item.height*.18 && !text.endsWith(' ')) text+=' '
        text+=item.str
        y=top
        end=x+item.width
        if(item.hasEOL) {text+='\n';y=undefined}
        if(text.length>maxText) throw new ImportError('This PDF contains too much text. Choose a shorter resume.')
      }
      text+='\n'
      page.cleanup()
    }
    if(!/[\p{L}\p{N}]/u.test(text)) throw new ImportError('No readable text found. This PDF may be a scan or photo. Try a text-based PDF, DOCX or TXT.')
    return text
  } catch(err) {
    if(err instanceof Error && err.name==='PasswordException')
      throw new ImportError('This PDF is password protected. Save an unlocked copy before importing.')
    throw err
  } finally {
    signal.removeEventListener('abort',abort)
    await task.destroy()
  }
}

