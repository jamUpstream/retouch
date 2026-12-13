import {expect,test} from 'vitest'
import {analyze} from '../../src/domain/analysis'
import {createResume,newLine} from '../../src/domain/resume'
import {review} from '../../worker/ai'

const blank=()=>createResume({target:'',talk:'',level:null,template:'Classic'})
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
