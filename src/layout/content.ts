import { contactNames, lineRows, type Line, type Resume } from '../domain/resume'
import { layouts, type Template } from '../domain/templates'

export const families = ['Newsreader + Inter','Inter','Source Serif 4','Lora','Arimo']
export const heading = 'Section heading'
export const rail = 16

// Prose and bullets default to left alignment in every template.
export function alignment(doc:Resume,name:string,format?:Line['format']) {
  if(format?.justify) return 'justify'
  const layout=layouts[doc.template]
  const defaultCenter=name===heading?layout.centerHeadings:layout.centerIdentity && (name==='Full name' || name==='Job title' || contactNames.includes(name))
  return (format?.center ?? defaultCenter)?'center':'left'
}

export function headingTint(accent:string) {
  return '#'+accent.slice(1).replace(/../g,hex=>Math.round(255*.89+parseInt(hex,16)*.11).toString(16))
}

export function appearance(style:Resume['style'], name:string, format:Line['format']={},template:Template='Column') {
  const layout=layouts[template]
  const title = name==='Full name'
  const label = name===heading
  const job = name==='Job title'
  const family = style.font===families[0] ? title?'Newsreader':'Inter' : style.font
  const bold = format.bold ?? (label || (title && layout.boldName) || ['Role and company','School','Project name','Certification','Title'].includes(name))
  const italic = format.italic ?? (name==='Dates' && template==='Compact')
  const size = format.size ?? (title ? Math.round(style.size*layout.nameScale) : job ? style.size+2 :
    label && (layout.rule || layout.band) ? style.size :
    label || contactNames.includes(name) ? Math.max(8,style.size-2) : style.size)
  const key = family.toLowerCase().replaceAll(' ','-')+'-latin-'+(bold?700:400)+'-'+(italic?'italic':'normal')
  const accent=layout.band?title:layout.rule?false:label||job
  return {family,key,bold,italic,size,underline:!!format.underline,justify:!!format.justify,color:accent?style.accent:'#1c1826',
    height:size*(title?1.25:style.spacing)}
}

export function lines(doc:Resume) {
  return doc.sections.filter(s=>s.visible).map(s=>{
    const entries=s.entries.filter(e=>e.visible).map(e=>lineRows([...e.lines,...e.bullets]).flatMap(row=>{
      const visible=row.filter(l=>l.visible)
      if(visible[0]?.joinPrevious) visible[0]={...visible[0],joinPrevious:false}
      return visible
    }))
    const label = s.type==='Personal info' ? undefined : {id:s.id,name:heading,text:s.heading,format:s.format}
    return {label,entries,breakBefore:s.pageBreak}
  })
}

export function content(doc:Resume) {
  return lines(doc).flatMap(s=>{
    const entries=s.entries.map(entry=>lineRows(entry).flatMap(row=>{
      const filled=row.filter(l=>l.text.trim())
      if(filled.length<2) return filled
      return [{...filled[0]!,text:filled.map(l=>l.text.trim()).join(' | ')}]
    })).filter(e=>e.length)
    return entries.length ? [{...s,entries,label:s.label?.text.trim()?s.label:undefined}] : []
  })
}

export function plainText(doc:Resume,uppercaseHeadings=false) {
  return content(doc).map(s=>(s.label?(uppercaseHeadings?s.label.text.toUpperCase():s.label.text)+'\n':'')+s.entries.map(entry=>
    entry.map(l=>(l.name==='Bullet'?'• ':'')+l.text).join('\n')).join('\n\n')).join('\n\n')+'\n'
}

