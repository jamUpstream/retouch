import { appearance, families } from './content'

const cache = new Map<string,Promise<ArrayBuffer>>()
export function fontBytes(key:string) {
  const existing=cache.get(key)
  if(existing) return existing
  const request=fetch('/fonts/'+key+'.ttf').then(async response=>{
    if(!response.ok) throw Error('Font unavailable')
    const data=await response.arrayBuffer()
    const face=await new FontFace(key,data).load()
    document.fonts.add(face)
    return data
  }).catch(err=>{ cache.delete(key); throw err })
  cache.set(key,request)
  return request
}
export async function loadFonts(style:Parameters<typeof appearance>[0]) {
  if(!families.includes(style.font)) throw Error('Unknown font')
  const keys=new Set<string>()
  for(const name of ['Full name','Body']) for(const bold of [true,false]) for(const italic of [true,false])
    keys.add(appearance(style,name,{bold,italic}).key)
  await Promise.all([...keys].map(fontBytes))
}

