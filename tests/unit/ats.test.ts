import {expect,test} from 'vitest'
import {atsFindings,compareText,exportCopy} from '../../src/domain/ats'
import {createResume} from '../../src/domain/resume'
import {analyze} from '../../src/domain/analysis'
import {plainText} from '../../src/layout/content'

const sample=()=>createResume({target:'Analyst',template:'Centre',level:null,talk:'Managed day-to-day scheduling.'})

test('ATS Safe preserves the original resume, name alignment and real punctuation',()=>{
  const doc=sample()
  const lines=doc.sections.flatMap(s=>s.entries[0]!.lines)
  const name=lines.find(l=>l.name==='Full name')!
  name.text='María López'
  name.format.center=true
  const summary=lines.find(l=>l.name==='Summary')!
  summary.text='Hands-on support, 2024 – 2026. Call +1 202-555-0142.'
  summary.format={justify:true,bold:true}
  const before=structuredClone(doc)
  const safe=exportCopy(doc,true,false)
  expect(safe.sections[0]!.entries[0]!.lines[0]!.format.center).toBe(true)
  expect(safe.sections[1]!.entries[0]!.lines[0]!.format).toMatchObject({bold:true,justify:false,center:false})
  expect(plainText(safe)).toContain('Hands-on support, 2024 - 2026. Call +1 202-555-0142.')
  expect(doc).toEqual(before)
  expect(exportCopy(doc,false,false)).toBe(doc)
})

test('analyzer offers targeted fixes and never changes other scripts automatically',()=>{
  const doc=sample()
  const skills=doc.sections.find(s=>s.type==='Skills')!.entries[0]!.lines[0]!
  skills.text='KΠ Reporting, KΠI, KPI, Ελληνικά, 日本語'
  const dates=doc.sections.find(s=>s.type==='Experience')!.entries[0]!.lines[1]!
  dates.text='June 2023 — Present'
  expect(analyze(doc).findings).toContainEqual(expect.objectContaining({node:dates.id,proposal:'June 2023 - Present'}))
  expect(atsFindings(doc).find(i=>i.node===skills.id)?.proposal).toBe('KPI Reporting, KPI, KPI, Ελληνικά, 日本語')
  expect(plainText(exportCopy(doc,true,false))).toContain('KΠ Reporting')
  expect(plainText(exportCopy(doc,true,true))).toContain('KPI Reporting')
  skills.visible=false
  dates.visible=false
  expect(atsFindings(doc)).toEqual([])
})

test('reading order comparison tolerates line wraps but flags lost spaces, swapped words and punctuation',()=>{
  const source='Day-to-day tasks 2024 - 2026'
  expect(compareText(source,'Day-to-day\ntasks 2024 - 2026')).toBeUndefined()
  for(const bad of ['tasks Day-to-day 2024 - 2026','Day-to-daytasks 2024 - 2026','Day-to-day tasks 20242026','Day-to-day tasks 2024 - 2026 extra'])
    expect(compareText(source,bad)).toContain('differs')
})
