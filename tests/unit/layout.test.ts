import {test,expect} from 'vitest'
import {createResume,newEntry,resumeSchema} from '../../src/domain/resume'
import {plainText,appearance} from '../../src/layout/content'
import {paginate,wrap,type Measure} from '../../src/layout/pages'
import {templates} from '../../src/domain/templates'
import {joinContacts} from '../../src/domain/editor'

test('joined contacts stay editable and export as one line without empty separators',()=>{
  const doc=fresh()
  const entry=doc.sections[0]!.entries[0]!
  const phone=entry.lines.find(l=>l.name==='Phone number')!
  const email=entry.lines.find(l=>l.name==='Email')!
  phone.text='+63 912 345 6789'
  email.text='mara@example.com'
  joinContacts(entry,email.id,phone.id)
  const saved=resumeSchema.parse(doc)
  const text=phone.text+' | '+email.text
  expect(plainText(saved)).toContain(text)
  expect(paginate(saved,measure).flat().some(row=>row.text===text)).toBe(true)
  email.text=''
  expect(plainText(doc)).not.toContain('|')
})

const fresh=()=>createResume({level:null,template:'Column',target:'Writer',talk:'Edited posts.'})
const measure:Measure=(face,text)=>face.size*.6*text.length

test('legacy resumes use Letter and longer sheets fit more rows before the next page',()=>{
  const doc=fresh()
  expect(resumeSchema.parse({...doc,style:{...doc.style,paperSize:undefined}}).style.paperSize).toBe('Letter')
  doc.sections[1]!.entries[0]!.lines[0]!.text='One line\n'.repeat(65)
  const counts=(['Letter','A4','Long Bond','Legal'] as const).map(paperSize=>{
    doc.style.paperSize=paperSize
    return paginate(doc,measure)[0]!.length
  })
  for(let i=1;i<counts.length;i++) expect(counts[i]).toBeGreaterThan(counts[i-1]!)
})

test('photo keeps centered names clear and leaves full width below the portrait',()=>{
  const doc=fresh()
  doc.template='Photo'
  doc.photo='data:image/jpeg;base64,/9j/2Q=='
  const name=doc.sections[0]!.entries[0]!.lines[0]!
  name.text='A very long full name that wraps'
  name.format.center=true
  doc.sections[1]!.entries[0]!.lines[0]!.text='Summary text'
  const rows=paginate(doc,measure).flat()
  const names=rows.filter(r=>r.id===name.id)
  expect(names.length).toBeGreaterThan(1)
  for(const row of names) expect(row.x+row.width).toBeLessThanOrEqual(680-doc.style.margin-160-24)
  expect(rows.find(r=>r.text==='SUMMARY')!.y).toBeGreaterThan(doc.style.margin+160)
})

test('new layouts change appearance while preserving the same readable content',()=>{
  const doc=fresh()
  const name=doc.sections[0]!.entries[0]!.lines[0]!
  name.text='Ana Reyes'
  doc.sections[1]!.entries[0]!.lines[0]!.text='Writer and editor'
  const sample=(template:typeof templates[number])=>paginate({...doc,template},measure).flat()
  const column=sample('Column')
  const classic=sample('Classic')
  const modern=sample('Modern')
  const compact=sample('Compact')
  expect(classic[0]!.x).toBeGreaterThan(doc.style.margin)
  expect(classic[2]!.decoration?.height).toBe(1)
  expect(modern[0]!.color).toBe(doc.style.accent)
  expect(modern[2]!.decoration?.height).toBe(modern[2]!.height)
  expect(compact.at(-1)!.y).toBeLessThan(column.at(-1)!.y)
  name.format={center:false,bold:false,size:23,underline:true}
  for(const template of templates){
    const rows=sample(template)
    expect(rows.map(r=>r.text)).toEqual(column.map(r=>r.text))
    expect(rows[0]).toMatchObject({x:doc.style.margin,bold:false,size:23,underline:true})
  }
})

test('hidden nodes, empty sections and placeholders never reach the output',()=>{
  const doc=fresh()
  const section=doc.sections[2]!
  const entry=section.entries[0]!
  entry.lines[0]!.text='Hidden role'
  entry.lines[0]!.visible=false
  const extra=newEntry('Experience','','Secret')
  extra.visible=false
  section.entries.push(extra)
  expect(plainText(doc)).toBe('Writer\n\nExperience\n• Edited posts.\n')
  section.visible=false
  expect(paginate(doc,measure).flat().map(row=>row.text)).toEqual(['Writer'])
  doc.sections[0]!.visible=false
  expect(paginate(doc,measure)).toEqual([])
})

test('manual breaks never create an empty first page and headings retain overrides',()=>{
  const doc=fresh()
  for(const s of doc.sections) s.pageBreak=true
  doc.sections[2]!.format={bold:false,size:22,underline:true}
  const pages=paginate(resumeSchema.parse(doc),measure)
  expect(pages).toHaveLength(2)
  expect(pages[1]![0]).toMatchObject({text:'EXPERIENCE',bold:false,size:22,underline:true})
  expect(appearance(doc.style,'Section heading').bold).toBe(true)
})

test.each(templates)('%s keeps heading and first line together and splits lengthy entries',template=>{
  const doc=fresh()
  doc.template=template
  doc.sections[1]!.entries[0]!.lines[0]!.text=Array(32).fill('Line').join('\n')
  doc.sections[2]!.entries[0]!.bullets[0]!.text='x'.repeat(10000)
  const pages=paginate(doc,measure)
  const page=pages.find(p=>p.some(row=>row.text==='EXPERIENCE'))!
  expect(page.at(-1)!.text).toContain('x')
  expect(pages.length).toBeGreaterThan(3)
  expect(pages.flat().map(r=>r.text).join('').match(/x/g)).toHaveLength(10000)
  for(const row of pages.flat()) {
    expect(row.x+row.width).toBeLessThanOrEqual(680-doc.style.margin)
    expect(row.y).toBeLessThan(880-doc.style.margin)
  }
})

test.each(templates)('%s reads top-to-bottom with headings above left-aligned content',template=>{
  const doc=fresh()
  doc.template=template
  doc.sections[0]!.entries[0]!.lines[0]!.text='Ana Reyes'
  doc.sections[1]!.entries[0]!.lines[0]!.text='Professional writer'
  const rows=paginate(doc,measure)[0]!
  expect(rows.map(r=>r.text)).toEqual(['Ana Reyes','Writer','SUMMARY','Professional writer','EXPERIENCE','• Edited posts.'])
  expect(rows.every((r,i)=>!i || r.y>rows[i-1]!.y)).toBe(true)
  expect(rows[3]!.x).toBe(doc.style.margin)
  expect(rows[5]!.x).toBe(doc.style.margin)
})

test('justify expands only wrapped lines, preserving word spaces and manual paragraph endings',()=>{
  const doc=fresh()
  const line=doc.sections[1]!.entries[0]!.lines[0]!
  line.text='Local community news and events '.repeat(5)+'end.\nA second paragraph.'
  line.format.justify=true
  const result=paginate(resumeSchema.parse(doc),measure).flat().filter(row=>row.id===line.id)
  expect(result[0]!.spacing!.extra).toBeGreaterThan(0)
  expect(result[0]!.spacing!.parts.join('')).toBe(result[0]!.text)
  expect(result[0]!.width).toBe(680-2*doc.style.margin)
  expect(result.at(-2)!.spacing).toBeUndefined()
  expect(result.at(-1)!.spacing).toBeUndefined()
  expect(plainText(doc)).toContain(line.text)
})

test('wrap keeps hard breaks and splits long words without breaking surrogate pairs',()=>{
  expect(wrap('abc🌿def\n\nOK',3,s=>[...s].length)).toEqual(['abc','🌿de','f','','OK'])
})

