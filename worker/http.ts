import type { D1Database } from '@cloudflare/workers-types'

export type Env={DB:D1Database;GOOGLE_CLIENT_ID?:string;GOOGLE_CLIENT_SECRET?:string;APP_ORIGIN?:string;
  OPENROUTER_API_KEY?:string;GROQ_API_KEY?:string}
export class Problem extends Error {
  constructor(public status:number,message:string){super(message)}
}
export const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
export const conflict=()=>new Problem(409,'This item changed. Refresh the library or save a copy to keep both versions.')
export async function digest(text:string) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function requireChange(result:{meta:{changes:number}}) {
  if(!result.meta.changes) throw conflict()
}
