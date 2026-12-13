import { getDocument,GlobalWorkerOptions } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ImportError,maxText } from './read'
import { marker } from './structure'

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
    let bullet:{x:number;height:number;top:number;page:number}|undefined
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
      let start=0
      let height=0
      let line=''
      function finishLine(){
        if(y===undefined) return
        // Retouch wraps under the first word, while new roles return to the margin.
        const indent=bullet?start-bullet.x:0
        const continuation=bullet && !marker.test(line) &&
          indent>height*.25 && indent<height*2.5 &&
          Math.abs(height-bullet.height)<1 &&
          (bullet.page===i ? bullet.top>y && bullet.top-y<=height*3.1 : bullet.page===i-1)
        if(continuation){
          text=text.trimEnd()+' '+line.trimStart()
        }else{
          text+=line
          bullet=marker.test(line)?{x:start,height,top:y,page:i}:undefined
        }
        if(bullet){bullet.top=y;bullet.page=i}
        text+='\n'
        y=undefined
        line=''
      }
      for(const item of content.items) {
        if(!('str' in item)) continue
        const x=item.transform[4]
        const top=item.transform[5]
        if(!item.str.trim()) {
          if(item.hasEOL) finishLine()
          continue
        }
        // A wide gap on a baseline separates a sidebar heading from its body.
        if(y!==undefined && (Math.abs(top-y)>Math.max(2,item.height*.4) || x-end>Math.max(36,item.height*3))) finishLine()
        if(y===undefined){start=x;height=item.height}
        else if(x-end>item.height*.18 && !line.endsWith(' ')) line+=' '
        line+=item.str
        y=top
        end=x+item.width
        if(item.hasEOL) finishLine()
        if(text.length+line.length>maxText) throw new ImportError('This PDF contains too much text. Choose a shorter resume.')
      }
      finishLine()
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

