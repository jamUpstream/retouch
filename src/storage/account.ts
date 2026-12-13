import { z } from 'zod'
import { duplicateResume,resumeSchema } from '../domain/resume'
import { librarySchema,type Action,type Library } from '../domain/library'
import { guestLibrary,localTransaction } from './guest'

const sessionSchema=z.object({user:z.object({id:z.uuid(),name:z.string(),createdAt:z.number().optional()}).nullable(),google:z.boolean()})
export let session:z.infer<typeof sessionSchema>={user:null,google:false}
export let migrationError=''
export const authResult=new URLSearchParams(location.search).get('auth')
let current:Library|undefined
class Conflict extends Error {}

async function request(path:string,method='GET',body?:unknown) {
  const response=await fetch('/api/'+path,{method,cache:'no-store',signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json','X-Retouch-Account':session.user?.id??''},
    body:body===undefined?undefined:JSON.stringify(body)}).catch(()=>{throw Error('Sync interrupted. Check your connection and retry.')})
  if(!response.headers.get('content-type')?.includes('application/json')){
    if(path==='session' && (response.ok || response.status===404)) return session
    throw Error('Sync is unavailable. Keep this tab open and retry.')
  }
  const data=await response.json()
  if(response.status===409) throw new Conflict(data.error)
  if(!response.ok) throw Error(data.error || 'Sync is unavailable. Try again later.')
  return data
}
export async function logout(){
  await request('logout','POST',{})
  location.replace('/resumes')
}
export function profileName(){
  if(session.user) return session.user.name
  try {return localStorage.getItem('retouch.guestName') || 'Guest'} catch {return 'Guest'}
}
export async function saveProfileName(name:string){
  if(session.user){
    const saved=await request('profile','PATCH',{name})
    session.user.name=saved.name
  } else localStorage.setItem('retouch.guestName',name)
}
const list=async()=>librarySchema.parse(await request('library'))
const fetchResume=async(id:string)=>resumeSchema.parse(await request('resumes/'+id))
const pendingKey=(id:string)=>'pending:'+session.user!.id+':'+id
const writer=crypto.randomUUID()
let recoveredWriter:string|undefined
export async function clearPending(id:string){
  if(!session.user) return
  await localTransaction(async store=>{
    const key=pendingKey(id)
    const record=await store.get(key)
    if(record && (record.writer===writer || record.writer===recoveredWriter)) await store.delete(key)
  })
  recoveredWriter=undefined
}
export async function openResume(id:string){
  if(!session.user) return {doc:(await guestLibrary()).resumes.find(r=>r.id===id),pending:false}
  z.uuid().parse(id)
  const pending=await localTransaction(store=>store.get(pendingKey(id)))
  if(pending) {
    recoveredWriter=pending.writer
    return {doc:resumeSchema.parse(pending.document),pending:true}
  }
  return {doc:await fetchResume(id),pending:false}
}

export async function library(action?:Action):Promise<Library>{
  if(!session.user) return guestLibrary(action)
  if(action?.type==='edit'){
    const key=pendingKey(action.id)
    const draft={...action.document,revision:action.revision}
    // Keep a recoverable draft until D1 acknowledges this exact edit.
    await localTransaction(async store=>{
      const pending=await store.get(key)
      if(pending && pending.writer!==writer && pending.writer!==recoveredWriter)
        throw Error('Another tab has unsynced changes. Retry later or save a copy.')
      await store.put({writer,document:draft},key)
    })
    try {
      await request('resumes/'+action.id,'PUT',{document:draft,expected:action.revision})
    } catch(error){
      if(!(error instanceof Conflict)) throw error
      // A previous attempt can commit just before the browser loses the response.
      const remote=await fetchResume(action.id)
      const expected=resumeSchema.parse({...draft,updatedAt:remote.updatedAt,position:remote.position,revision:action.revision+1})
      if(JSON.stringify(expected)!==JSON.stringify(remote)) throw error
    }
    await clearPending(action.id)
    return {folders:[],resumes:[]}
  }
  if(action?.type==='create'){
    await request('resumes/'+action.resume.id,'PUT',{document:action.resume,expected:0})
    return {folders:[],resumes:[action.resume]}
  }
  if(action?.type==='folder'){
    await request('folders/'+crypto.randomUUID(),'PUT',{name:action.name,expected:0})
  } else if(action?.type==='deleteFolder'){
    await request('folders/'+action.id,'DELETE',{revision:action.revision})
  } else if(action){
    const item=current?.resumes.find(doc=>doc.id===action.id)
    if(!item) throw Error('Refresh your library first.')
    if(action.type==='duplicate'){
      const copy=duplicateResume(await fetchResume(action.id))
      await request('resumes/'+copy.id,'PUT',{document:copy,expected:0})
    } else {
      await request('library','PATCH',{...action,expected:action.type==='purge'?action.revision:item.revision})
    }
  }
  current=await list()
  return current
}

type Claim={owner:string;device:string}
async function migrate(owner:string){
  const plan=await localTransaction(async store=>{
    const existing=await store.get('transfer') as Claim|undefined
    if(existing && existing.owner!==owner) throw Error('A transfer is pending for another account. Sign back into that account to finish it.')
    if(!existing && (authResult!=='success'||sessionStorage.getItem('retouch.signin')!=='pending')) return
    const claim=existing??{owner,device:crypto.randomUUID()}
    const stored=await store.get('library')
    if(!stored) return
    const snapshot=librarySchema.parse(stored)
    await store.put(claim,'transfer')
    return {...claim,snapshot}
  })
  if(!plan) return
  const {device,snapshot}=plan
  const folders=new Map<string,string>()
  for(const source of snapshot.folders){
    const {id}=await request('migrate','POST',{device,kind:'folder',source})
    folders.set(source.id,z.uuid().parse(id))
  }
  const remote=await list()
  for(const folder of snapshot.folders){
    if(!remote.folders.some(f=>f.id===folders.get(folder.id) && f.name.toLowerCase()===folder.name.toLowerCase()))
      throw Error('Folder verification failed.')
  }
  for(const source of snapshot.resumes){
    const {id}=await request('migrate','POST',{device,kind:'resume',source})
    const actual=await fetchResume(z.uuid().parse(id))
    const expected={...source,id,folder:source.folder?folders.get(source.folder):null,position:actual.position}
    if(JSON.stringify(expected)!==JSON.stringify(actual)) throw Error('A resume changed during transfer.')
  }
  await localTransaction(async store=>{
    const live=await store.get('library')
    if((await store.get('transfer'))?.device!==device) return
    if(JSON.stringify(librarySchema.parse(live))!==JSON.stringify(snapshot)) throw Error('Guest data changed during transfer.')
    await store.delete('library')
    await store.delete('transfer')
  })
}
let started:Promise<void>|undefined
export function initialize(){
  return started??=(async()=>{
    try {session=sessionSchema.parse(await request('session'))}
    catch {
      if(authResult==='success' || sessionStorage.getItem('retouch.account')) throw Error('Could not verify your account. Reload to retry.')
      return
    }
    if(authResult==='success' && !session.user) throw Error('Session unavailable. Check that cookies are enabled.')
    if(session.user) sessionStorage.setItem('retouch.account',session.user.id)
    else sessionStorage.removeItem('retouch.account')
    if(session.user) {
      try {await migrate(session.user.id)}
      catch(error){
        migrationError=(error instanceof Error?error.message:'Transfer paused.')+' Unconfirmed guest data remains on this device.'
      }
    }
    if(authResult) sessionStorage.removeItem('retouch.signin')
  })()
}
