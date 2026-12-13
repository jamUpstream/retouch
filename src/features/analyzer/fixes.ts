import type {Finding} from '../../domain/analysis'
import {newEntry,newLine,newSection,type Resume} from '../../domain/resume'
import {session} from '../../storage/account'

export type Fix=Finding & {original?:string;accepted?:string;skipped?:boolean}
function key(id:string){return 'retouch.review.'+(session.user?.id??'guest')+'.'+id}
export function saveFixes(id:string,items:Fix[]){
  sessionStorage.setItem(key(id),JSON.stringify(items))
}
export function readFixes(id:string):Fix[]{
  try{return JSON.parse(sessionStorage.getItem(key(id))??'[]')}catch{return []}
}
export function locate(doc:Resume,fix:Finding){
  const sections=doc.sections.filter(s=>s.visible&&s.type===fix.section)
  const section=fix.node?sections.find(s=>s.id===fix.node||s.entries.some(e=>
    e.visible&&[...e.lines,...e.bullets].some(l=>l.visible&&l.id===fix.node))):sections[0]
  const entry=section?.entries.find(e=>e.visible&&(!fix.node||[...e.lines,...e.bullets].some(l=>l.id===fix.node)))
  const line=entry&&[...entry.lines,...entry.bullets].find(l=>l.visible&&(fix.node?l.id===fix.node:l.name===fix.field))
  const value=fix.field==='Section heading'?section?.heading:line?.text
  return {section,entry,line,value:value??'',missing:!!fix.node&&value===undefined}
}

export function proposal(doc:Resume,fix:Fix){
  const {value}=locate(doc,fix)
  if(fix.original!==undefined&&value!==fix.original) return value
  if(fix.proposal) return fix.proposal
  if(fix.field==='Section heading') return fix.section
  if(fix.field==='Summary'&&!value){
    const title=locate(doc,{...fix,section:'Personal info',field:'Job title'}).value
    const skills=locate(doc,{...fix,section:'Skills',field:'Skills'}).value
    if(title&&skills) return title+' with skills in '+skills.replace(/[.]+$/,'')+'.'
  }
  if(fix.field==='Bullet'){
    const text=value.trim().replace(/^I\s+/i,'').replace(/^responsible for\s+/i,'Handled ')
      .replace(/^helped with\s+/i,'Supported ').replace(/^worked on\s+/i,'Contributed to ')
    return text?text[0]!.toUpperCase()+text.slice(1).replace(/([^.!?])$/,'$1.'):text
  }
  return value
}

// Build the update only after approval. Hidden fields and unrelated entries stay untouched.
export function applyFix(doc:Resume,fix:Fix,value:string){
  const target=locate(doc,fix)
  if(target.missing) return
  const section=target.section??newSection(fix.section)
  if(!target.section) doc.sections.push(section)
  if(fix.field==='Section heading'){section.heading=value;return}
  const entry=target.entry??section.entries.find(e=>e.visible)??newEntry(fix.section)
  if(!section.entries.includes(entry)) section.entries.push(entry)
  const list=fix.field==='Bullet'?entry.bullets:entry.lines
  const line=target.line??list.find(l=>l.visible&&l.name===fix.field)
  if(line) line.text=value
  else list.push(newLine(fix.field,value))
}
