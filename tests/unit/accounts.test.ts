import { beforeAll,afterAll,expect,test,vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { Miniflare,convertV4MiniflareOptions } from 'miniflare'
import { api } from '../../worker/api'
import { digest,type Env } from '../../worker/http'
import { createResume } from '../../src/domain/resume'
import { librarySchema } from '../../src/domain/library'

const origin='https://test.invalid'
const env={} as Env
const alice=crypto.randomUUID(),bob=crypto.randomUUID()
const mf=new Miniflare(convertV4MiniflareOptions({compatibilityDate:'2026-12-01',modules:true,script:'export default {fetch(){return new Response()}}',d1Databases:['DB']}))
beforeAll(async()=>{
  const db=await mf.getD1Database('DB')
  env.DB=db as unknown as Env['DB']
  for(const sql of readFileSync('migrations/0001_accounts.sql','utf8').split(';').filter(t=>t.trim())) await db.prepare(sql).run()
  for(const id of [alice,bob]){
    await db.prepare('INSERT INTO users VALUES (?,?,?,0)').bind(id,id,id).run()
    await db.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await digest(id),id,Date.now()+600000).run()
  }
},20000)
afterAll(()=>mf.dispose())
function call(user:string,path:string,method='GET',data?:unknown,account=user,from=origin){
  return api(new Request(origin+'/api/'+path,{method,body:data?JSON.stringify(data):undefined,
    headers:{Origin:from,Cookie:'__Host-session='+user,'Content-Type':'application/json','X-Retouch-Account':account}}),env)
}
const sample=()=>createResume({target:'Designer',template:'Photo',talk:'Private text',level:null})
test('AI requires configuration, limits requests atomically and falls back once on throttling',async()=>{
  const data={task:'bullet',source:'I wrote reports'}
  const guest=()=>call('unknown','ai','POST',data,'')
  expect((await guest()).status).toBe(503)
  const reply=()=>Response.json({choices:[{message:{content:'{"text":"Wrote reports"}'}}]})
  const send=vi.fn(reply).mockImplementationOnce(()=>new Response(null,{status:429}))
  vi.stubGlobal('fetch',send)
  env.OPENROUTER_API_KEY='test'
  env.GROQ_API_KEY='fallback'
  try{
    expect(await (await call(alice,'ai/usage')).json()).toMatchObject({limit:10,personalRemaining:10,siteRemaining:50})
    expect(await (await call('unknown','ai/usage','GET',undefined,'')).json()).toMatchObject({limit:3,remaining:3,siteRemaining:50})
    expect((await call(alice,'ai/usage','GET',undefined,bob)).status).toBe(403)
    expect((await call(alice,'ai','POST',{...data,model:'paid'})).status).toBe(400)
    expect((await call(alice,'ai','POST',data,bob)).status).toBe(403)
    expect(await (await call(alice,'ai','POST',data)).json()).toMatchObject({remaining:9,text:'Wrote reports'})
    expect(send).toHaveBeenCalledTimes(2)
    expect(JSON.stringify(send.mock.calls)).toContain('openrouter/free')
    expect(JSON.stringify(send.mock.calls)).toContain('api.groq.com')
    const unsafe=()=>Response.json({choices:[{message:{content:'{"text":"Wrote 900 reports"}'}}]})
    send.mockImplementationOnce(unsafe).mockImplementationOnce(unsafe)
    expect((await guest()).status).toBe(422)
    const batch=await Promise.all([guest(),guest(),guest()])
    expect(batch.map(r=>r.status).sort()).toEqual([200,200,429])
    expect(await (await call('unknown','ai/usage','GET',undefined,'')).json()).toMatchObject({personalRemaining:0,siteRemaining:46})
    expect(send).toHaveBeenCalledTimes(6)
    send.mockImplementation(()=>Response.json({choices:[{message:{content:'{"issues":[]}'}}]}))
    const scan=(id:string)=>call(id,'ai','POST',{task:'scan',source:'Created reports'},id==='unknown'?'':id)
    expect(await (await scan('unknown')).json()).toMatchObject({remaining:0,limit:1})
    expect((await scan('unknown')).status).toBe(429)
    expect((await Promise.all(Array.from({length:6},()=>scan(alice)))).filter(r=>r.ok)).toHaveLength(5)
    expect(await (await call(alice,'ai/usage?task=scan')).json()).toMatchObject({limit:5,remaining:0})
    expect(await (await call(alice,'ai/usage')).json()).toMatchObject({personalRemaining:9,siteRemaining:40})
    const day=Math.floor(Date.now()/86400000)
    await env.DB.prepare("INSERT INTO ai_usage VALUES ('other',?,40,?)").bind(day,day+1).run()
    expect((await scan(bob)).status).toBe(429)
    expect((await call(bob,'ai','POST',data)).status).toBe(429)
    expect(await (await call(bob,'ai/usage')).json()).toMatchObject({personalRemaining:10,siteRemaining:0,remaining:0})
    expect(send).toHaveBeenCalledTimes(12)
  }finally{
    vi.unstubAllGlobals()
    delete env.OPENROUTER_API_KEY
    delete env.GROQ_API_KEY
  }
})
test('scan retries rejected and invalid replies, keeps valid items and restores personal quota if both fail',async()=>{
  await env.DB.prepare('DELETE FROM ai_usage').run()
  env.GROQ_API_KEY='primary'
  env.OPENROUTER_API_KEY='fallback'
  const good={line:1,advice:'Clarify who used the report.'}
  const invalid={line:4,advice:'Unknown line'}
  const result=(issues:unknown[])=>Response.json({choices:[{message:{content:JSON.stringify({issues})}}]})
  const send=vi.fn(()=>result([invalid,good]))
  vi.stubGlobal('fetch',send)
  const scan=()=>call('unknown','ai','POST',{task:'scan',source:'Prepared reports'},'')
  try{
    send.mockImplementationOnce(()=>new Response(null,{status:401})).mockImplementationOnce(()=>result([invalid]))
    const failure=await scan()
    expect(failure.status).toBe(503)
    expect(await failure.json()).toMatchObject({remaining:1,personalRemaining:1,siteRemaining:49})
    expect(JSON.stringify(send.mock.calls[0])).toContain('api.groq.com')
    expect(JSON.stringify(send.mock.calls[1])).toContain('openrouter.ai')
    send.mockImplementationOnce(()=>result([invalid]))
    expect(await (await scan()).json()).toMatchObject({remaining:0,siteRemaining:48,issues:[good]})
    expect(send).toHaveBeenCalledTimes(4)
    expect((await scan()).status).toBe(429)
  }finally{
    vi.unstubAllGlobals()
    delete env.GROQ_API_KEY
    delete env.OPENROUTER_API_KEY
    await env.DB.prepare('DELETE FROM ai_usage').run()
  }
})
test('denies anonymous, wrong tab account, cross-origin writes, foreign reads, updates and folder references',async()=>{
  const doc=sample(),url='resumes/'+doc.id
  expect((await call('unknown','library')).status).toBe(401)
  expect((await call(alice,'library','GET',undefined,bob)).status).toBe(403)
  expect((await call(alice,url,'PUT',{},alice,'https://elsewhere.invalid')).status).toBe(403)
  const folder=crypto.randomUUID()
  expect((await call(alice,'folders/'+folder,'PUT',{name:'Hiring',expected:0})).status).toBe(200)
  doc.folder=folder
  expect((await call(alice,url,'PUT',{document:doc,expected:0})).status).toBe(200)
  expect((await call(bob,url)).status).toBe(404)
  expect((await call(bob,url,'PUT',{document:doc,expected:1})).status).toBe(409)
  expect((await call(bob,url,'PUT',{document:doc,expected:0})).status).toBe(409)
  expect((await call(alice,url,'PUT',{document:doc,expected:1})).status).toBe(200)
  expect((await call(alice,url,'PUT',{document:doc,expected:1})).status).toBe(409)
  expect((await call(alice,'folders/'+folder,'DELETE',{revision:1})).status).toBe(200)
  expect((await (await call(alice,url)).json()).folder).toBeNull()
})
test('folder-first migration remaps collisions, includes Trash and reconciles lost acknowledgments',async()=>{
  const device=crypto.randomUUID(),folder={id:crypto.randomUUID(),name:'Projects'}
  const doc=sample(),url='resumes/'+doc.id
  await call(alice,'folders/'+folder.id,'PUT',{name:'Existing',expected:0})
  await call(alice,url,'PUT',{document:doc,expected:0})
  doc.folder=folder.id
  doc.deletedAt=Date.now()
  const move=(kind:string,source:unknown)=>call(alice,'migrate','POST',{device,kind,source})
  expect((await move('resume',doc)).status).toBe(409)
  await move('folder',folder)
  const mapped=await (await move('folder',folder)).json()
  expect(mapped.id).not.toBe(folder.id)
  await move('resume',doc)
  const copied=await (await move('resume',doc)).json()
  expect(copied.id).not.toBe(doc.id)
  const actual=await (await call(alice,'resumes/'+copied.id)).json()
  expect(actual).toMatchObject({folder:mapped.id,deletedAt:doc.deletedAt,sections:doc.sections})
  expect((await (await call(alice,url)).json()).deletedAt).toBeNull()
  expect((await move('resume',{...doc,title:'Edited offline'})).status).toBe(409)
  const list=librarySchema.parse(await (await call(alice,'library')).json())
  expect(list.resumes.filter(r=>r.folder===mapped.id)).toHaveLength(1)
  expect((await call(bob,'resumes/'+copied.id)).status).toBe(404)
})
test('orders, moves, trashes, restores and permanently deletes with revision guards',async()=>{
  const one=sample(),two=sample()
  for(const document of [one,two]) await call(alice,'resumes/'+document.id,'PUT',{document,expected:0})
  const modify=(type:string,expected:number)=>call(alice,'library','PATCH',{type,id:two.id,over:one.id,folder:null,expected})
  expect((await modify('order',1)).status).toBe(200)
  const items=librarySchema.parse(await (await call(alice,'library')).json())
  expect(items.resumes.slice(0,2).map(d=>d.id)).toEqual([one.id,two.id])
  for(const [i,type] of ['move','trash','restore','trash','purge'].entries()) expect((await modify(type,i+1)).status).toBe(200)
  expect((await call(alice,'resumes/'+two.id)).status).toBe(404)
})
test('display names are validated and isolated by account',async()=>{
  expect((await call(alice,'profile','PATCH',{name:'  '})).status).toBe(400)
  expect((await call(alice,'profile','PATCH',{name:'A'.repeat(101)})).status).toBe(400)
  expect((await call(alice,'profile','PATCH',{name:'Wrong account'},bob)).status).toBe(403)
  expect((await call(alice,'profile','PATCH',{name:'  Ana  '})).status).toBe(200)
  expect((await (await call(alice,'session')).json()).user.name).toBe('Ana')
  expect((await (await call(bob,'session')).json()).user.name).toBe(bob)
})
test('Google flow uses a challenge and rejects a mismatched callback, logout revokes the session',async()=>{
  const config={...env,APP_ORIGIN:origin,GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:crypto.randomUUID()}
  const start=await api(new Request(origin+'/api/auth/google'),config)
  const url=new URL(start.headers.get('location')!)
  expect(url.searchParams.get('code_challenge_method')).toBe('S256')
  expect(url.searchParams.get('nonce')).toBeTruthy()
  const cookie=start.headers.get('set-cookie')!
  expect(cookie).toContain('Secure; HttpOnly; SameSite=Lax')
  const failed=await api(new Request(origin+'/api/auth/callback?state=wrong&code=x',{headers:{cookie}}),config)
  expect(failed.headers.get('location')).toContain('auth=failed')
  expect((await call(bob,'logout','POST',{})).status).toBe(200)
  expect((await call(bob,'library')).status).toBe(401)
})
