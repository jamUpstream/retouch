import {expect,test} from 'vitest'
import {analyze} from '../../src/domain/analysis'
import {createResume,newLine} from '../../src/domain/resume'
import {review} from '../../worker/ai'

const blank=()=>createResume({target:'',talk:'',level:null,template:'Classic'})
test('every bullet contributes to impact and full marks require all local checks',()=>{
  const doc=sample('Designer','Designer for retail brands.','Designed packaging for 10 stores.\nOrganized weekly meetings with clients.')
  const fields=doc.sections.flatMap(s=>s.entries[0]!.lines)
  for(const [name,text] of Object.entries({'Full name':'Ana Reyes',Email:'ana@example.com','Role and company':'Designer, Shop',Skills:'Packaging',School:'Example University'}))
    fields.find(l=>l.name===name)!.text=text
  expect(analyze(doc).score).toBeLessThan(100)
  doc.sections.find(s=>s.type==='Experience')!.entries[0]!.bullets[1]!.text='Organized weekly meetings with 12 clients.'
  expect(analyze(doc).score).toBe(100)
})
function sample(title:string,summary:string,talk:string){
  const doc=createResume({target:title,talk,level:null,template:'Classic'})
  doc.sections.find(s=>s.type==='Summary')!.entries[0]!.lines[0]!.text=summary
  return doc
}
test('flags a repeated result only with shared context and keeps suggestions out of AI input',()=>{
  const doc=sample('Operations VA','Virtual assistant who reduced errors by 48 percent.','Automated operations reporting and reduced errors by 48%.')
  const result=analyze(doc)
  expect(result.localReview).toHaveLength(1)
  expect(result.localReview[0]).toMatchObject({field:'Summary',advice:expect.stringContaining('48 percent')})
  expect(result.source).not.toContain('Operations VA')
  expect(analyze(sample('','Grew sales by 48%.','Reduced errors by 48%.')).localReview).toEqual([])
})
test('role hints target the unsupported section and ignore hidden evidence',()=>{
  const doc=sample('Graphic Designer','Designed packaging for retailers.','Coordinated 20 weekly calls.')
  const work=doc.sections.find(s=>s.type==='Experience')!.entries[0]!
  work.bullets.push({...newLine('Bullet','Designed packaging.'),visible:false})
  expect(analyze(doc).localReview).toMatchObject([{node:work.bullets[0]!.id,advice:expect.stringContaining('Graphic Designer')}])
  expect(analyze(sample('Graphic Designer','Managed sales.','Designed 12 logos.')).localReview[0]?.field).toBe('Summary')
  expect(analyze(sample('','Managed sales.','Designed 12 logos.')).localReview).toHaveLength(0)
})
test('checks individual bullets even when another has a metric and does not invent figures',()=>{
  const doc=sample('','','Processed 200–300 leads.\nIntroduced Microsoft 365 in 2025.\nSaved 120 hours quarterly.')
  const result=analyze(doc)
  expect(result.localReview).toHaveLength(1)
  expect(result.localReview[0]?.node).toBe(doc.sections.find(s=>s.type==='Experience')!.entries[0]!.bullets[1]!.id)
  expect(result.localReview[0]?.proposal).toBeUndefined()
  expect(result.localReview[0]?.advice).toContain('verified result')
})
test('blank resumes score zero and basic scoring never mutates the resume',()=>{
  const doc=blank()
  const copy=structuredClone(doc)
  expect(analyze(doc).score).toBe(0)
  expect(analyze(doc).findings.length).toBeGreaterThan(0)
  expect(doc).toEqual(copy)
})
test('scans exclude personal fields, hidden content and recognizable identifiers',()=>{
  const doc=blank()
  const personal=doc.sections.find(s=>s.type==='Personal info')!
  personal.entries[0]!.lines[0]!.text='Secret Name'
  const work=doc.sections.find(s=>s.type==='Experience')!.entries[0]!
  const bullet=newLine('Bullet','Created 10 reports for sales using Excel')
  work.bullets.push(bullet,{...newLine('Bullet','private'),visible:false},newLine('Bullet','Send results to test@example.com'))
  const skills=doc.sections.find(s=>s.type==='Skills')!
  skills.entries[0]!.lines[0]!.text='Python'
  skills.visible=false
  const result=analyze(doc,'Python and Excel')
  expect(result.source).not.toMatch(/Secret Name|private|test@example|Python/)
  expect(result.scanRows[0]?.node).toBe(bullet.id)
  expect(result.missing).toEqual(['python'])
  expect(result.score).toEqual(analyze(doc).score)
  expect(result.score).toBeGreaterThan(0)
})
test('AI reviews must reference real resume lines and never supply a score',()=>{
  const data={task:'scan' as const,source:'Reported results'}
  const issue={line:1,advice:'Who read your reports?'}
  expect(review(data,{issues:[issue]})).toEqual({issues:[issue]})
  expect(()=>review(data,{issues:[issue],score:100})).toThrow()
  for(const change of [{line:0},{line:2},{advice:'See https://example.com'}])
    expect(()=>review(data,{issues:[{...issue,...change}]})).toThrow()
})
test('scan proposals must preserve numbers and use facts from their own line',()=>{
  const data={task:'scan' as const,source:'Experience · Bullet — I wrote 12 reports\nSkills · Skills — Python'}
  const issue={line:1,advice:'Lead with the action.'}
  const run=(proposal:string)=>review(data,{issues:[{...issue,proposal}]})
  expect(run('Wrote 12 reports.')).toEqual({issues:[{...issue,proposal:'Wrote 12 reports.'}]})
  for(const text of ['Wrote 13 reports','Wrote reports','Wrote 12 Python reports','Wrote 12 reports for Acme'])
    expect(run(text)).toEqual({issues:[issue]})
})
