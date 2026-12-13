import { createResume,newSection,newEntry,newLine,type Entry,type Section,type Resume } from '../domain/resume'
import { cleanText,ImportError } from './read'

const headings:Record<string,Section['type']>={
  summary:'Summary',profile:'Summary','professional summary':'Summary',objective:'Summary','about me':'Summary',
  experience:'Experience','work history':'Experience','work experience':'Experience',
  'employment history':'Experience','professional experience':'Experience','employment':'Experience',
  education:'Education','academic background':'Education',skills:'Skills','technical skills':'Skills',
  'core competencies':'Skills','key skills':'Skills',projects:'Projects','selected projects':'Projects',
  certifications:'Certifications',certificates:'Certifications',awards:'Custom',languages:'Custom',
  interests:'Custom',references:'Custom','volunteer experience':'Custom',publications:'Custom'
}
export const marker=/^(?:[-*–]\s+|[•●▪◦‣]\s*)/
const date=/\b(?:19|20)\d\d\b/
const link=/^(?:https?:\/\/|www\.|[\w-]+\.[a-z]{2,}(?:\/|$))/i

function put(entry:Entry,name:string,text:string) {
  const line=entry.lines.find(l=>l.name===name)!
  line.text=line.text?line.text+'\n'+text:text
}

function personal(entry:Entry,rows:string[]) {
  const identities=['Full name','Job title']
  for(const row of rows) {
    for(const part of row.split(/[|·\t]/)) {
      const value=part.trim()
      if(!value) continue
      const field=value.includes('@') && /\S{1,128}@\S{1,255}\.\S+/.test(value)?'Email':/linkedin\.com\//i.test(value)?'LinkedIn':
        link.test(value)?'Website':/^(?:(?:phone|tel|mobile):?\s*)?\+?[\d\s().-]{7,}$/i.test(value)?'Phone number':
        identities.shift()??'Contact line'
      put(entry,field,value)
    }
  }
}

function fill(section:Section,rows:string[]) {
  const type=section.type
  let entry=section.entries[0]!
  if(type==='Personal info') return personal(entry,rows)
  if(type==='Summary'||type==='Skills') {
    entry.lines[0]!.text=rows.join('\n').trim()
    return
  }
  let separate=false
  let hasBullets=false
  for(const row of rows) {
    if(!row) { separate=true;continue }
    const bullet=marker.test(row)
    const dates=date.test(row) && row.length<80 && !bullet && entry.lines.some(l=>l.name==='Dates')
    const first=entry.lines[0]!
    if(first.text && !bullet && !dates && (separate || hasBullets ||
      (type==='Education' && entry.lines.at(-1)!.text))) {
      entry=newEntry(type)
      section.entries.push(entry)
      hasBullets=false
    }
    separate=false
    if(bullet) {
      hasBullets=true
      entry.bullets.push(newLine('Bullet',row.replace(marker,'')))
    }
    else if(dates && entry.lines[0]!.text) put(entry,'Dates',row)
    else if(!entry.lines[0]!.text) entry.lines[0]!.text=row
    else if(type==='Experience') entry.bullets.push(newLine('Bullet',row))
    else if(type==='Projects' && link.test(row)) put(entry,'Link',row)
    else put(entry,entry.lines[1]!.name,row)
  }
}

// Source order is authoritative. Keep unrecognized lines available for correction.
export function structure(text:string,filename:string,template:Resume['template']) {
  const doc=createResume({template,target:'',talk:'',level:null})
  doc.title=filename.replace(/\.[^.]+$/,'').trim().slice(0,120)||'Imported resume'
  doc.sections=[]
  let section=newSection('Personal info')
  let rows:string[]=[]
  function finish() {
    fill(section,rows)
    doc.sections.push(section)
    rows=[]
  }
  for(const raw of cleanText(text).split('\n')) {
    const row=raw.trim()
    if(row.length>20000) throw new ImportError('A line is over 20,000 characters. Split it into shorter lines.')
    const split=row.indexOf(':')
    const label=split<0?row:row.slice(0,split).trim()
    const key=label.toLowerCase()
    const type=Object.hasOwn(headings,key)?headings[key]:undefined
    if(type) {
      finish()
      section=newSection(type)
      section.heading=label
      if(split>=0 && row.slice(split+1).trim()) rows.push(row.slice(split+1).trim())
    } else if(/^(personal info|contact(?: information| details)?)\s*:?$/i.test(row) && section.type==='Personal info') continue
    else rows.push(row)
  }
  finish()
  if(doc.sections.length>80 || doc.sections.some(s=>s.entries.some(e=>[...e.lines,...e.bullets].some(l=>l.text.length>20000))))
    throw new ImportError('This resume has too many sections or a field over 20,000 characters. Split it into shorter sections.')
  return doc
}

