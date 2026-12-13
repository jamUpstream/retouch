const types = {
  pdf:['application/pdf'],
  docx:['application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/zip'],
  txt:['text/plain']
}
export const maxBytes=5*1024*1024
export const maxText=100000

export class ImportError extends Error {}

export function checkFile(file:Pick<File,'name'|'size'|'type'>) {
  if(file.size>maxBytes) throw new ImportError('Choose a file up to 5 MB.')
  if(!file.size) throw new ImportError('The file is empty. Choose another resume.')
  const ext=/\.(pdf|docx|txt)$/i.exec(file.name)?.[1]?.toLowerCase() as keyof typeof types | undefined
  if(!ext) throw new ImportError('Choose a PDF, DOCX or TXT file.')
  const mime=file.type.toLowerCase().split(';')[0]
  if(mime && mime!=='application/octet-stream' && !types[ext].includes(mime))
    throw new ImportError('The file type does not match its extension. Export a fresh copy and try again.')
  return ext
}

export function cleanText(input:string) {
  const text=input.replace(/\r\n?/g,'\n').replace(/\u00ad/g,'').trim()
  if(!/[\p{L}\p{N}]/u.test(text)) throw new ImportError('No readable text found. Choose a text-based file.')
  if(text.length>maxText || text.split('\n').length>3000)
    throw new ImportError('This resume has too much text. Use up to 100,000 characters and 3,000 lines.')
  return text
}

export async function readResume(file:File,signal:AbortSignal) {
  const kind=checkFile(file)
  const bytes=new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  const starts=(...values:number[])=>values.every((v,i)=>bytes[i]===v)
  const pdf=starts(37,80,68,70,45)
  const zip=starts(80,75,3,4)
  const office=starts(208,207,17,224,161,177,26,225)
  if(office && kind==='docx') throw new ImportError('This Word file may be encrypted or in an older format. Save an unlocked DOCX and try again.')
  if(pdf!==(kind==='pdf') || zip!==(kind==='docx') || office)
    throw new ImportError('The file contents do not match the extension. Choose a valid '+kind.toUpperCase()+' file.')
  try {
    let text:string
    if(kind==='pdf') text=await (await import('./pdf')).pdfText(bytes,signal)
    else if(kind==='docx') text=await wordText(bytes,signal)
    else {
      text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
      if(/[\x00-\x08\x0b\x0e-\x1f\x7f]/.test(text)) throw Error()
    }
    return cleanText(text)
  } catch(err) {
    if(err instanceof ImportError || signal.aborted) throw err
    throw new ImportError(kind==='txt'?'Choose a plain text file saved as UTF-8.':
      'Could not read this '+kind.toUpperCase()+'. The file may be damaged. Export it again or try TXT.')
  }
}

function wordText(bytes:Uint8Array<ArrayBuffer>,signal:AbortSignal) {
  return new Promise<string>((resolve,reject)=>{
    const worker=new Worker(new URL('./word.worker.ts',import.meta.url),{type:'module'})
    const abort=()=>{stop();reject(signal.reason)}
    const timer=setTimeout(()=>{stop();reject(new ImportError('This DOCX took too long to read. Try a simpler file or TXT.'))},30000)
    function stop() {
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      worker.terminate()
    }
    signal.addEventListener('abort',abort,{once:true})
    worker.onerror=()=>{stop();reject(Error())}
    worker.onmessage=({data})=>{
      stop()
      if(data.error) reject(new ImportError(data.error))
      else resolve(data.text)
    }
    worker.postMessage(bytes,[bytes.buffer])
  })
}

