import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose'
import { digest,json,Problem,type Env } from './http'

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const cookie=(name:string,value:string,ttl:number)=>
  '__Host-'+name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+ttl
function read(req:Request,name:string){
  return req.headers.get('Cookie')?.split(/;\s*/).find(s=>s.startsWith('__Host-'+name+'='))?.split('=')[1]
}
function redirect(location:string,...cookies:string[]){
  const headers=new Headers({Location:location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'})
  for(const c of cookies) headers.append('Set-Cookie',c)
  return new Response(null,{status:302,headers})
}
export function configured(env:Env,url:URL){
  return !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.APP_ORIGIN===url.origin)
}
export async function google(req:Request,env:Env,url:URL) {
  if(!configured(env,url)) throw new Problem(503,'Google sign-in is not configured on this site.')
  const client_id=env.GOOGLE_CLIENT_ID!, client_secret=env.GOOGLE_CLIENT_SECRET!
  const secret=new TextEncoder().encode(client_secret)
  const redirect_uri=url.origin+'/api/auth/callback'
  const query=url.searchParams
  if(url.pathname==='/api/auth/google'){
    const state=crypto.randomUUID(),nonce=crypto.randomUUID(),verifier=await digest(crypto.randomUUID()+crypto.randomUUID())
    const destination=query.get('from')==='start'?'/start':'/resumes'
    const flow=await new SignJWT({state,nonce,verifier,destination}).setProtectedHeader({alg:'HS256'}).setExpirationTime('10m').sign(secret)
    const params=new URLSearchParams({client_id,redirect_uri,state,nonce,response_type:'code',scope:'openid profile',
      code_challenge_method:'S256',code_challenge:await digest(verifier),prompt:'select_account'})
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+params,cookie('flow',flow,600))
  }
  const clear=cookie('flow','',0)
  let destination='/start'
  try {
    const {payload:flow}=await jwtVerify(read(req,'flow')??'',secret,{algorithms:['HS256'],requiredClaims:['exp','nonce','state','verifier']})
    if(flow.destination==='/resumes') destination='/resumes'
    const code=query.get('code')
    if(!code || !query.get('state') || query.get('state')!==flow.state) throw Error()
    const result=await fetch('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(8000),
      body:new URLSearchParams({client_id,client_secret,code,redirect_uri,grant_type:'authorization_code',code_verifier:String(flow.verifier)})})
    if(!result.ok) throw Error()
    const token=await result.json() as {id_token:string}
    const {payload}=await jwtVerify(token.id_token,keys,{issuer:['https://accounts.google.com','accounts.google.com'],
      algorithms:['RS256'],audience:client_id,requiredClaims:['sub','exp','iat','nonce']})
    if(payload.nonce!==flow.nonce || !payload.sub || (payload.azp && payload.azp!==client_id)) throw Error()
    const name=typeof payload.name==='string'?payload.name.slice(0,100):'Google account'
    const now=Date.now(),ttl=604800
    // Use Google's name only when creating the profile. Later edits belong to Retouch.
    const user=await env.DB.prepare('INSERT INTO users VALUES (?,?,?,?) ON CONFLICT(google_sub) DO UPDATE SET google_sub=excluded.google_sub RETURNING id')
      .bind(crypto.randomUUID(),payload.sub,name,now).first<{id:string}>()
    const raw=await digest(crypto.randomUUID()+crypto.randomUUID())
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
      env.DB.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await digest(raw),user!.id,now+ttl*1000)
    ])
    return redirect(destination+'?auth=success',clear,cookie('session',raw,ttl))
  } catch {return redirect(destination+'?auth=failed',clear)}
}
export async function session(req:Request,env:Env) {
  const token=read(req,'session')
  if(!token) return null
  const hash=await digest(token)
  const user=await env.DB.prepare('SELECT users.id,display_name AS name,created_at AS createdAt FROM users JOIN sessions ON users.id=user_id WHERE token_hash=? AND expires_at>?')
    .bind(hash,Date.now()).first<{id:string;name:string;createdAt:number}>()
  return user?{user,hash}:null
}
export async function logout(env:Env,hash:string){
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(hash).run()
  const response=json({ok:true})
  response.headers.append('Set-Cookie',cookie('session','',0))
  return response
}
