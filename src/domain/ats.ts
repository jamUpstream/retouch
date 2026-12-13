import type {Resume} from './resume'
import type {Finding} from './analysis'

function dateRanges(text:string){
  return text.replace(/\b((?:19|20)\d{2})[ \t]*[‐‑‒–—−﹣－][ \t]*(?=(?:(?:19|20)\d{2}\b|present\b|current\b|now\b|[A-Za-z]{3,9}\.?\s+\d{4}\b))/gi,'$1 - ')
}

function latinKpi(text:string){
  return text.replace(/(?<![\p{L}\p{N}])(?:KΠI?|[KΚК][PΡР][IΙІ])(?=s?(?![\p{L}\p{N}]))/gu,
    word=>/[KPI]/.test(word)?'KPI':word)
}

export function atsFindings(doc:Resume){
  const findings:(Finding & {kind:'kpi'|'mixed'|'date'})[]=[]
  for(const section of doc.sections){
    if(!section.visible) continue
    const fields=section.entries.filter(e=>e.visible).flatMap(e=>[...e.lines,...e.bullets]).filter(l=>l.visible&&l.text.trim())
    if(!fields.length) continue
    if(section.type!=='Personal info') fields.push({name:'Section heading',text:section.heading,id:section.id,visible:true,format:{}})
    for(const {name:field,text,id:node} of fields){
      const issue={section:section.type,field,node}
      const proposal=latinKpi(text)
      if(proposal!==text) findings.push({...issue,kind:'kpi',advice:'Check the lookalike letters in KPI. Use Latin letters if you mean the metric.',proposal})
      else if(/(?:[a-z][\p{Script=Greek}\p{Script=Cyrillic}]|[\p{Script=Greek}\p{Script=Cyrillic}][a-z])/iu.test(text))
        findings.push({...issue,kind:'mixed',advice:'Check the mix of Latin and Greek or Cyrillic letters. Keep it if intentional.'})
      if(dateRanges(text)!==text) findings.push({...issue,kind:'date',advice:'Use a plain hyphen between dates for simpler text extraction.',proposal:dateRanges(text)})
    }
  }
  return findings
}

export function exportCopy(doc:Resume,safe:boolean,fixKpi:boolean){
  if(!safe&&!fixKpi) return doc
  const copy=structuredClone(doc)
  const clean=(text:string)=>{
    if(safe) text=dateRanges(text)
    return fixKpi?latinKpi(text):text
  }
  for(const section of copy.sections){
    section.heading=clean(section.heading)
    if(safe && section.format) section.format.justify=false
    for(const entry of section.entries) for(const line of [...entry.lines,...entry.bullets]){
      line.text=clean(line.text)
      if(safe) line.format={...line.format,justify:false,center:line.name==='Full name'?line.format.center:false}
    }
  }
  return copy
}

export function compareText(expected:string,actual:string){
  const compact=(s:string)=>s.normalize().trim().replace(/\s+/g,' ')
  const source=compact(expected),result=compact(actual)
  if(source===result) return
  let i=0
  while(source[i]===result[i]) i++
  const excerpt=(s:string)=>s.slice(Math.max(0,i-18),i+38)
  return 'Text or reading order differs. Expected “'+excerpt(source)+'”. Found “'+excerpt(result)+'”.'
}
