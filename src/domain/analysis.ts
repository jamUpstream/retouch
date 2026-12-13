import type {Resume,Section} from './resume'
import {atsFindings} from './ats'
import {writingChecks} from './writing'

export type Finding={section:Section['type'];field:string;node?:string;advice:string;proposal?:string}
export const findingTitle=(f:Finding)=>f.section===f.field?f.field:f.section+' · '+f.field
const stop=new Set('the and you your our for with from this that will are who has have can all new any into their they able must work role job team years year experience required preferred skills including responsibilities qualifications ability strong looking candidate join about company part using such need should other highly ideal excellent working position knowledge minimum please apply'.split(' '))
function words(text:string){
  return text.toLowerCase().match(/[\p{L}\p{N}]+(?:[+#]+|\.[\p{L}\p{N}]+)?/gu)??[]
}

export function analyze(doc:Resume,job=''){
  const sections=doc.sections.filter(s=>s.visible)
  const rows=sections.flatMap(section=>section.entries.filter(e=>e.visible).flatMap(entry=>
    [...entry.lines,...entry.bullets].filter(l=>l.visible&&l.text.trim()).map(l=>({
      section:section.type,node:l.id,name:l.name,text:l.text.trim().replace(/\s+/g,' ')
    }))))
  const field=(name:string)=>rows.find(r=>r.name===name)
  const bullets=rows.filter(r=>r.name==='Bullet'&&(r.section==='Experience'||r.section==='Projects'))
  const writing=writingChecks(rows,bullets)
  const checksForExport=atsFindings(doc)
  const weak=bullets.find(b=>/^(?:i |responsible for|helped with|worked on|duties included)/i.test(b.text)||words(b.text).length<4)
  const long=bullets.find(b=>words(b.text).length>35)
  const repeated=bullets.find((b,i)=>bullets.slice(0,i).some(other=>other.text.toLowerCase()===b.text.toLowerCase()))
  const summary=field('Summary')
  const missingHeading=sections.find(s=>s.type!=='Personal info'&&!s.heading.trim())
  const role=field('Role and company')??field('Project name')
  const findings:Finding[]=[]
  function check(pass:unknown,section:Finding['section'],field:string,advice:string,node?:string){
    if(!pass) findings.push({section,field,advice,node})
    return Boolean(pass)
  }
  const checks={
    'Contact details':[
      check(field('Full name'),'Personal info','Full name','Add your full name so employers can identify your resume.'),
      check(rows.some(r=>r.section==='Personal info'&&(/\S+@\S+\.\S+/.test(r.text)||r.text.replace(/\D/g,'').length>=7)),'Personal info','Email','Add a working email address so employers can reach you.')
    ],
    'Section structure':[
      missingHeading?check(false,missingHeading.type,'Section heading','Give this section a clear heading.',missingHeading.id):rows.some(r=>r.section!=='Personal info'),
      check(summary,'Summary','Summary','Add a short summary of your role and most relevant experience.'),
      check(field('Skills'),'Skills','Skills','List the tools and skills you actually use.'),
      check(field('School')||field('Certification'),'Education','School','Add the school or training provider you attended.')
    ],
    'Experience & impact':[
      check(role,'Experience','Role and company','Add a job or project with its title and organization.'),
      check(bullets.length,role?.section??'Experience','Bullet','Describe your contribution in a bullet under a job or project.'),
      ...(bullets.length?writing.measures:[false])
    ],
    'Writing clarity':[
      ...(bullets.length?[
        check(!weak,weak?.section??'Experience','Bullet','Start with a specific action and explain what it achieved.',weak?.node),
        check(!long,long?.section??'Experience','Bullet','Split this long bullet into shorter points.',long?.node),
        check(!repeated,repeated?.section??'Experience','Bullet','Replace the repeated bullet with a distinct contribution.',repeated?.node)
      ]:[false,false,false]),
      !!summary&&check(words(summary.text).length<=80,'Summary','Summary','Shorten your summary to the highlights most relevant to this role.',summary.node),
      !!summary&&writing.roleAndSummary,
      !!rows.length&&!checksForExport.length
    ]
  }
  const groups=Object.entries(checks).map(([label,values])=>({label,passed:values.filter(Boolean).length,total:values.length}))
  const tests=Object.values(checks).flat()
  const score=rows.length?Math.floor(100*tests.filter(Boolean).length/tests.length):0
  const evidence=rows.filter(r=>r.section!=='Personal info')
  const present=new Set(words(evidence.map(r=>r.text).join(' ')))
  const keywords=[...new Set(words(job).filter(w=>(w.length>=3||['ai','ux','ui','hr','qa','it'].includes(w))&&!stop.has(w)&&!(/^\d+$/.test(w))))].slice(0,40)
  const missing=keywords.filter(w=>!present.has(w))
  const scanRows=evidence.map(r=>({...r,text:(r.section+' · '+r.name+' — '+r.text)
    .replace(/\S+@\S+|https?:\/\/\S+|(?:\+?\d[\s().-]*){7,}/gi,'[removed]')}))
  const localReview=[...writing.findings,...checksForExport]
  findings.push(...localReview)
  return {score,groups,findings,localReview,keywords,missing,scanRows,source:scanRows.map(r=>r.text).join('\n'),hasText:!!rows.length}
}
