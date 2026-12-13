import type {Finding} from './analysis'

type Row={section:Finding['section'];name:string;node:string;text:string}
const generic=new Set('and the for with from senior junior lead manager specialist professional experienced years work team results improved increased reduced saved more than'.split(' '))

function topics(text:string){
  const expanded=text.toLowerCase().replace(/\bva\b/g,'virtual assistant').replace(/\bux\b/g,'user experience')
    .replace(/\bhr\b/g,'human resources').replace(/\bqa\b/g,'quality assurance')
  return (expanded.match(/\p{L}{3,}/gu)??[]).filter(w=>!generic.has(w))
    .map(w=>w.replace(/^(automat|design|market|develop|engineer|analy|manag|coordinat|operat)(?:e|ed|er|ers|ing|ion|ions|ist|yst|ysis|ics|ment)$/,'$1').replace(/s$/,''))
}

// Match explicit quantities. Calendar years and product versions alone are weak evidence.
function metrics(text:string){
  const matches=text.matchAll(/(?<![\p{L}\d.])(?:[$€£₱]\s*)?\d+(?:[.,]\d+)*(?:\s*[-–—]\s*\d+)?(?:\s*(?:%|percent\b|hours?\b|hrs?\b|minutes?\b|days?\b|weeks?\b|months?\b|[kmx]\b))?(?![\p{L}\d])/giu)
  const result=[]
  for(const match of matches){
    const value=match[0]
    if(/^(?:19|20)\d{2}$/.test(value)||/^(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}$/.test(value)) continue
    const before=text.slice(Math.max(0,match.index-45),match.index)
    if(/\b(?:office|microsoft|windows|version|iso|python|ga|analytics)\s*$/i.test(before)) continue
    const after=text.slice(match.index+value.length,match.index+value.length+45)
    result.push({value,key:value.toLowerCase().replace(/\s/g,'').replace('percent','%').replace(/[–—]/,'-'),
      context:topics(before).slice(-3).concat(topics(after).slice(0,3))})
  }
  return result
}

export function writingChecks(rows:Row[],bullets:Row[]){
  const summary=rows.find(r=>r.name==='Summary')
  const title=rows.find(r=>r.name==='Job title')
  const findings:Finding[]=[]
  const measured=bullets.map(row=>({row,metrics:metrics(row.text)}))
  const missing=measured.filter(item=>!item.metrics.length)
  if(summary){
    const evidence=new Map<string,Set<string>>()
    for(const item of measured) for(const metric of item.metrics){
      const terms=evidence.get(metric.key)??new Set<string>()
      metric.context.forEach(word=>terms.add(word))
      evidence.set(metric.key,terms)
    }
    const repeated=metrics(summary.text).find(m=>m.context.some(word=>evidence.get(m.key)?.has(word)))
    if(repeated) findings.push({section:'Summary',field:'Summary',node:summary.node,
      advice:'The figure '+repeated.value+' also appears in a bullet about similar work. Consider keeping the detail there and using your summary for your specialty.'})
  }
  const experience=rows.filter(r=>r.section==='Experience'||r.section==='Projects')
  if(title && summary && experience.length){
    const terms=new Set(topics(title.text))
    const related=(text:string)=>topics(text).some(word=>terms.has(word))
    const inSummary=related(summary.text)
    const inWork=experience.some(r=>related(r.text))
    if(terms.size && (!inSummary||!inWork)){
      const gap=!inSummary&&!inWork?'summary and experience':!inSummary?'summary':'experience'
      const target=inSummary?(bullets[0]??experience[0]!):summary
      findings.push({section:target.section,field:target.name,node:target.node,
        advice:'Your '+gap+' may need a clearer connection to “'+title.text.slice(0,80)+'”. Highlight a relevant task or transferable skill if accurate.'})
    }
  }
  const roleAndSummary=findings.length===0
  for(const {row} of missing){
    findings.push({section:row.section,field:row.name,node:row.node,
      advice:'What changed because of this work? Add a verified result, such as weekly volume or time saved, or describe who benefited.'})
  }
  return {findings,roleAndSummary,measures:measured.map(item=>item.metrics.length>0)}
}
