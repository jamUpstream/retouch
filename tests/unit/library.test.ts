import 'fake-indexeddb/auto'
import {expect, test} from 'vitest'
import {createResume, duplicateResume, resumeSchema} from '../../src/domain/resume'
import {emptyLibrary, updateLibrary, filterResumes} from '../../src/domain/library'
import {guestLibrary} from '../../src/storage/guest'

const setup = {target:'Designer',level:'First job',template:'Centre',talk:'Designed a logo.'} as const

test('deleting a folder preserves its resumes, Trash and other folders',()=>{
  const library=emptyLibrary()
  const id=library.folders[0]!.id,other=library.folders[1]!.id
  const active=createResume(setup,id),trashed=createResume(setup,id)
  trashed.deletedAt=Date.now()
  library.resumes=[active,trashed,createResume(setup,other)]
  const result=updateLibrary(library,{type:'deleteFolder',id})
  expect(result.folders.map(f=>f.id)).toEqual([other])
  expect(result.resumes.map(r=>r.folder)).toEqual([null,null,other])
  expect(filterResumes(result,'trash').map(r=>r.id)).toEqual([trashed.id])
  expect(filterResumes(result,'all')[0]).toMatchObject({id:active.id,sections:active.sections})
  expect(()=>updateLibrary(result,{type:'deleteFolder',id})).toThrow()
})

test('saving a photo keeps its shape and clearing it removes the stored image',()=>{
  const doc=createResume({...setup,template:'Photo'})
  const library=updateLibrary(emptyLibrary(),{type:'create',resume:doc})
  doc.photo='data:image/jpeg;base64,/9j/2Q=='
  doc.photoShape='Circle'
  const saved=updateLibrary(library,{type:'edit',id:doc.id,revision:doc.revision,document:doc})
  expect(saved.resumes[0]).toMatchObject({photo:doc.photo,photoShape:'Circle'})
  delete doc.photo
  const cleared=updateLibrary(saved,{type:'edit',id:doc.id,revision:saved.resumes[0]!.revision,document:doc})
  expect(cleared.resumes[0]!.photo).toBeUndefined()
})

test('orders sections by level and keeps guest words verbatim', () => {
  const first = createResume(setup)
  expect(first.sections[2]?.type).toBe('Education')
  expect(first.sections.at(-1)?.entries[0]?.bullets[0]?.text).toBe(setup.talk)
  expect(createResume({...setup,level:'Changing careers'}).sections[2]?.type).toBe('Skills')
  expect(createResume({...setup,level:null}).sections[2]?.type).toBe('Experience')
  expect(resumeSchema.safeParse({...first,title:' '}).success).toBe(false)
})

test('copies have independent identities and formatting', () => {
  const original = createResume(setup)
  const copy = duplicateResume(original)
  const ids = (doc: typeof copy) => JSON.stringify(doc).match(/"id":"[^"]+"/g)!
  expect(ids(copy).some(id => ids(original).includes(id))).toBe(false)
  copy.style.size = 17
  expect(original.style.size).toBe(14)
})

test('trash retains folder and restore returns it there', () => {
  const empty = emptyLibrary()
  const folder = empty.folders[0]!.id
  const doc = createResume(setup,folder)
  const library = updateLibrary(empty,{type:'create',resume:doc})
  const trashed = updateLibrary(library,{type:'trash',id:doc.id})
  expect(filterResumes(trashed,folder)).toHaveLength(0)
  expect(filterResumes(trashed,'trash')).toHaveLength(1)
  const restored = updateLibrary(trashed,{type:'restore',id:doc.id})
  expect(filterResumes(restored,folder,'DESIGN')).toHaveLength(1)
  expect(empty.resumes).toHaveLength(0)
})

test('permanent deletion only accepts the confirmed revision in Trash',()=>{
  const doc=createResume(setup)
  const other=createResume(setup)
  const library=updateLibrary(updateLibrary(emptyLibrary(),{type:'create',resume:other}),{type:'create',resume:doc})
  const trash=updateLibrary(library,{type:'trash',id:doc.id})
  const purge={type:'purge',id:doc.id,revision:trash.resumes[0]!.revision} as const
  const restored=updateLibrary(trash,{type:'restore',id:doc.id})
  expect(()=>updateLibrary(restored,purge)).toThrow()
  expect(()=>updateLibrary(updateLibrary(restored,{type:'trash',id:doc.id}),purge)).toThrow()
  const saved=updateLibrary(trash,purge)
  expect(saved.resumes.map(r=>r.id)).toEqual([other.id])
  expect(saved.resumes[0]!.position).toBe(0)
})

test('concurrent IndexedDB writes survive reload, invalid writes preserve existing data', async () => {
  const docs = [createResume(setup),createResume(setup)]
  await Promise.all(docs.map(resume => guestLibrary({type:'create',resume})))
  const data = await guestLibrary()
  expect(data.resumes).toHaveLength(2)
  await expect(guestLibrary({type:'rename',id:docs[0]!.id,title:' '})).rejects.toThrow()
  expect(await guestLibrary()).toEqual(data)
})
