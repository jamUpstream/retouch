import { expect, test } from 'vitest'
import { historyReducer, updateText, strength, moveNode, type History } from '../../src/domain/editor'
import { createResume, duplicateNode, newSection, withContactFields } from '../../src/domain/resume'
import { emptyLibrary, updateLibrary } from '../../src/domain/library'

const fresh = () => createResume({level:null,template:'Column',target:'',talk:''})

test('legacy contact text and IDs survive without duplicate fields or extra score',()=>{
  const doc=fresh()
  const entry=doc.sections[0]!.entries[0]!
  entry.lines=entry.lines.filter(l=>['Full name','Job title','Contact line'].includes(l.name))
  entry.lines[2]!.text='Manila · sample@example.com'
  const upgraded=withContactFields(doc)
  const lines=upgraded.sections[0]!.entries[0]!.lines
  expect(lines.at(-1)).toEqual(entry.lines[2])
  expect(lines).toHaveLength(7)
  expect(withContactFields(upgraded)).toEqual(upgraded)
  lines.find(l=>l.name==='Email')!.text='sample@example.com'
  expect(strength(upgraded).score).toBe(13)
})

test('typing coalesces by field, undo and redo restore whole document states',()=>{
  const doc = fresh()
  const id = doc.sections[0]!.entries[0]!.lines[0]!.id
  let state:History = {current:doc,past:[],future:[]}
  for (const text of ['M','Ma','Mara']) {
    state = historyReducer(state,{type:'change',group:id,time:text.length*100,mutate:d=>updateText(d,id,text)})
  }
  expect(state.past).toHaveLength(1)
  expect(strength(state.current).score).toBe(13)
  const undo = historyReducer(state,{type:'undo'})
  expect(undo.current).toEqual(doc)
  expect(historyReducer(undo,{type:'redo'}).current).toEqual(state.current)
  expect(historyReducer(undo,{type:'change',time:1000,mutate:d=>d.sections.pop()}).future).toEqual([])
})

test('hidden fields do not count toward strength',()=>{
  const doc=fresh()
  const info=doc.sections[0]!
  const name=info.entries[0]!.lines[0]!
  name.text='Sam'
  expect(strength(doc).next?.[1]).toBe('Job title')
  info.visible=false
  expect(strength(doc).score).toBe(0)
  info.visible=true
  info.entries[0]!.visible=false
  expect(strength(doc).score).toBe(0)
})

test('reordering and duplication preserve content with unique IDs',()=>{
  const doc=fresh()
  for (const kind of ['Custom','Projects','Certifications'] as const) {
    const s=newSection(kind)
    doc.sections.push(s)
    moveNode(doc.sections,s.id,doc.sections[0]!.id)
    expect(doc.sections[0]?.type).toBe(kind)
    const copy=duplicateNode(s)
    expect(copy.entries[0]?.lines[0]?.id).not.toBe(s.entries[0]?.lines[0]?.id)
    expect(copy.entries[0]?.lines[0]?.name).toBe(s.entries[0]?.lines[0]?.name)
  }
})

test('a stale or trashed document cannot overwrite a saved edit',()=>{
  const doc=fresh()
  const library=updateLibrary(emptyLibrary(),{type:'create',resume:doc})
  const action={type:'edit',document:doc,id:doc.id,revision:1} as const
  const saved=updateLibrary(library,action)
  expect(()=>updateLibrary(saved,action)).toThrow(/another tab/)
  const bin=updateLibrary(library,{type:'trash',id:doc.id})
  expect(()=>updateLibrary(bin,action)).toThrow()
})
