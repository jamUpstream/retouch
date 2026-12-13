import { z } from 'zod'
import { configured,google,logout,session } from './auth'
import { library } from './library'
import { suggest,usage } from './ai'
import { json,Problem,type Env } from './http'

export async function api(req:Request,env:Env):Promise<Response>{
  try {
    const url=new URL(req.url)
    const path=url.pathname
    const method=req.method
    if(method!=='GET' && (req.headers.get('Origin')!==url.origin || !req.headers.get('Content-Type')?.startsWith('application/json')))
      throw new Problem(403,'Request origin rejected.')
    if(method==='GET' && ['/api/auth/google','/api/auth/callback'].includes(path)) return await google(req,env,url)
    const active=await session(req,env)
    if((method==='POST' && path==='/api/ai') || (method==='GET' && path==='/api/ai/usage')){
      if((req.headers.get('X-Retouch-Account')||null)!==(active?.user.id??null))
        throw new Problem(403,'Your account changed. Refresh before requesting suggestions.')
      return method==='GET'?json(await usage(req,env,active?.user.id,false,url.searchParams.get('task')==='scan')):await suggest(req,env,active?.user.id)
    }
    if(method==='GET' && path==='/api/session') return json({user:active?.user??null,google:configured(env,url)})
    if(!active) throw new Problem(401,'Sign in again to sync. Keep this tab open.')
    const owner=active.user.id
    if(req.headers.get('X-Retouch-Account')!==owner) throw new Problem(403,'Account changed. Reopen this page with the original account.')
    if(method==='POST' && path==='/api/logout') return await logout(env,active.hash)
    const store=library(env.DB,owner)
    const match=path.match(/^\/api\/(resumes|folders)\/([^/]+)$/)
    const id=match?z.uuid().parse(match[2]):null
    if(method==='GET' && path==='/api/library') return await store.list()
    if(method==='GET' && id && match?.[1]==='resumes') return json(await store.get(id))
    if(Number(req.headers.get('Content-Length'))>1800000) throw new Problem(413,'Resume exceeds the account size limit.')
    const body=method==='GET'?null:await req.json()
    if(method==='PATCH' && path==='/api/profile'){
      const {name}=z.object({name:z.string().trim().min(1).max(100)}).parse(body)
      await env.DB.prepare('UPDATE users SET display_name=? WHERE id=?').bind(name,owner).run()
      return json({name})
    }
    if(method==='POST' && path==='/api/migrate') return await store.migrate(body)
    if(method==='PATCH' && path==='/api/library') return await store.modify(body)
    if(id && method==='PUT' && match?.[1]==='resumes') return await store.put(id,body)
    if(id && (method==='PUT'||method==='DELETE') && match?.[1]==='folders') return await store.changeFolder(id,body,method==='DELETE')
    return json({error:'Unknown route.'},404)
  } catch(error){
    if(error instanceof Problem) return json({error:error.message},error.status)
    if(error instanceof z.ZodError || error instanceof SyntaxError) return json({error:'Invalid request.'},400)
    if(error instanceof Error && /constraint failed/i.test(error.message)) return json({error:'That item already exists or the folder is unavailable. Refresh and try again.'},409)
    return json({error:'Account storage is unavailable or at its free limit. Try again later.'},503)
  }
}
