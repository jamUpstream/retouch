import { test,expect } from 'vitest'
import { checkFile,readResume,maxBytes,cleanText } from '../../src/import/read'
import { structure } from '../../src/import/structure'
import { resumeSchema } from '../../src/domain/resume'
import { plainText } from '../../src/layout/content'

test('validates size, suffix and supplied MIME before reading',()=>{
  const valid={name:'Resume.PDF',size:maxBytes,type:'application/pdf'}
  expect(checkFile(valid)).toBe('pdf')
  expect(checkFile({...valid,type:''})).toBe('pdf')
  expect(()=>checkFile({...valid,size:0})).toThrow(/empty/)
  expect(()=>checkFile({...valid,size:maxBytes+1})).toThrow(/5 MB/)
  expect(()=>checkFile({...valid,type:'text/plain'})).toThrow(/extension/)
  expect(()=>checkFile({...valid,name:'cv.pdf.exe'})).toThrow(/PDF, DOCX/)
})

test('rejects mismatched signatures, empty text and binary data',async()=>{
  const read=(body:BlobPart,name:string)=>readResume(new File([body],name),new AbortController().signal)
  await expect(read('not a pdf','cv.pdf')).rejects.toThrow(/contents/)
  await expect(read('%PDF-1.6','cv.txt')).rejects.toThrow(/contents/)
  await expect(read('no zip','cv.docx')).rejects.toThrow(/contents/)
  await expect(read(' \n ','cv.txt')).rejects.toThrow(/No readable/)
  await expect(read(new Uint8Array([0,255]),'cv.txt')).rejects.toThrow(/UTF-8/)
  await expect(read('\ufeffJosé\r\nManager','CV.TXT')).resolves.toBe('José\nManager')
  expect(()=>cleanText('x'.repeat(100001))).toThrow(/too much/)
})

test('recognizes common headings, contacts, dates, jobs and custom sections in order',()=>{
  const doc=structure('Ana Reyes\nDesigner\n+63 912 123 4567 | ana@example.com | linkedin.com/in/ana\nProfessional Summary\nDesign lead\nWORK EXPERIENCE\nDesigner, A\n2022 – Present\n• Built reports\n- Wrote briefs\nAssistant, B\n2020 – 2021\n• Filed reports\nEducation\nMy School\nBA Arts\n2019\nSkills: Research, planning\nLanguages\nEnglish','ana.v2.TXT','Sidebar')
  expect(resumeSchema.parse(doc).title).toBe('ana.v2')
  expect(doc.template).toBe('Sidebar')
  expect(doc.sections.map(s=>s.type)).toEqual(['Personal info','Summary','Experience','Education','Skills','Custom'])
  expect(doc.sections[0]!.entries[0]!.lines.slice(0,5).map(l=>l.text)).toEqual(['Ana Reyes','Designer','+63 912 123 4567','ana@example.com','linkedin.com/in/ana'])
  const jobs=doc.sections[2]!.entries
  expect(jobs).toHaveLength(2)
  expect(jobs[0]!.bullets.map(b=>b.text)).toEqual(['Built reports','Wrote briefs'])
  expect(jobs[1]!.lines[1]!.text).toBe('2020 – 2021')
  expect(doc.sections[3]!.entries[0]!.lines.map(l=>l.text)).toEqual(['My School','BA Arts','2019'])
  expect(plainText(doc)).toContain('Research, planning')
  expect(plainText(doc)).toContain('Languages\nEnglish')
})

test('never substitutes sample data or silently truncates long fields',()=>{
  const text='A single line without a heading'
  expect(plainText(structure(text,'raw.txt','Centre')).trim()).toEqual(text)
  expect(()=>structure('Summary\n'+'x'.repeat(20001),'long.txt','Column')).toThrow(/20,000/)
})

