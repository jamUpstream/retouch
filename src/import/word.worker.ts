import { ZipReader,ZipWriter,Uint8ArrayReader,Uint8ArrayWriter } from '@zip.js/zip.js'
import mammoth from 'mammoth'

class WordError extends Error {}
const limit=24*1024*1024
const tooLarge='This DOCX expands beyond the safe limit. Remove large images or try TXT.'

async function extract(data:Uint8Array) {
  const reader=new ZipReader(new Uint8ArrayReader(data),{useWebWorkers:false})
  const output=new ZipWriter(new Uint8ArrayWriter(),{useWebWorkers:false,level:0})
  const parts=new Set<string>()
  let count=0, total=0
  try {
    for await(const entry of reader.getEntriesGenerator()) {
      if(++count>512 || (total+=entry.uncompressedSize)>limit) throw new WordError(tooLarge)
      if(entry.encrypted) throw new WordError('This DOCX is encrypted. Save an unlocked copy before importing.')
      // Rebuild only the two XML parts needed for raw body text. Never open embedded media.
      const name=entry.filename
      if(entry.directory || !['word/document.xml','[Content_Types].xml'].includes(name)) continue
      if(parts.has(name)) throw Error()
      parts.add(name)
      if(entry.uncompressedSize>8*1024*1024) throw new WordError(tooLarge)
      const xml=new Uint8Array(entry.uncompressedSize)
      let offset=0
      await entry.getData(new WritableStream<Uint8Array>({
        write(chunk) {
          if(offset+chunk.length>xml.length) throw new WordError(tooLarge)
          xml.set(chunk,offset)
          offset+=chunk.length
        }
      }),{checkSignature:true})
      const source=new TextDecoder('utf-8',{fatal:true}).decode(xml)
      if(offset!==xml.length || /<!DOCTYPE|<!ENTITY/i.test(source)) throw Error()
      if(name==='word/document.xml' ? !/<(?:\w+:)?body\b/.test(source) :
        !source.includes('wordprocessingml.document.main+xml')) throw Error()
      await output.add(name,new Uint8ArrayReader(xml))
    }
    if(parts.size!==2) throw Error()
    const safe=await output.close()
    const result=await mammoth.extractRawText({arrayBuffer:new Uint8Array(safe).buffer})
    return result.value.replace(/\n\n/g,'\n')
  } finally { await reader.close() }
}

self.onmessage=async ({data})=>{
  try { self.postMessage({text:await extract(data)}) }
  catch(err) { self.postMessage({error:err instanceof WordError ? err.message :
    'Could not read this DOCX. Export a fresh Word document or choose a TXT file.'}) }
}

