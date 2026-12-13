import type { D1Database } from '@cloudflare/workers-types'
import { z } from 'zod'
import { resumeSchema,type Resume } from '../src/domain/resume'
import { conflict,digest,json,Problem,requireChange } from './http'

const folder=z.object({id:z.uuid(),name:z.string().trim().min(1).max(50).refine(n=>!['trash','all resumes'].includes(n.toLowerCase()))})
const revision=z.int().positive()
const patch=z.discriminatedUnion('type',[
  z.object({type:z.literal('move'),folder:z.uuid().nullable()}),
  z.object({type:z.literal('rename'),title:z.string().trim().min(1).max(120)}),
  z.object({type:z.literal('order'),over:z.uuid()}),
  z.object({type:z.enum(['trash','restore','purge'])})
])
const migration=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('folder'),source:folder}),
  z.object({kind:z.literal('resume'),source:resumeSchema})
])
type Row={id:string;data:string;title:string;folder_id:string|null;position:number;revision:number;updated_at:number;deleted_at:number|null}
function decode(row:Row):Resume {
  return {...JSON.parse(row.data),id:row.id,title:row.title,folder:row.folder_id,position:row.position,
    revision:row.revision,updatedAt:row.updated_at,deletedAt:row.deleted_at}
}
function encode(doc:Resume){
  const data=JSON.stringify(doc)
  if(new TextEncoder().encode(data).length>1750000) throw new Problem(413,'This resume exceeds the 1.75 MB account limit. Keep a local export and reduce its size.')
  // Library cards only need headings and the name, never the full photo or job history.
  const summary=JSON.stringify({...doc,photo:undefined,sections:doc.sections.filter(s=>s.visible).slice(0,5).map(s=>({
    ...s,entries:s.type==='Personal info'?s.entries.filter(e=>e.visible).slice(0,1).map(e=>({...e,bullets:[],
      lines:e.lines.filter(l=>l.name==='Full name').slice(0,1).map(l=>({...l,text:l.text.slice(0,160)}))})):[]}))
  })
  return {data,summary}
}
const columns='id,title,folder_id,position,revision,updated_at,deleted_at'
export function library(db:D1Database,owner:string) {
  const sql=(statement:string,...params:unknown[])=>db.prepare(statement).bind(owner,...params)
  async function get(id:string){
    const row=await sql('SELECT '+columns+',document_json AS data FROM resumes WHERE user_id=? AND id=?',id).first<Row>()
    if(!row) throw new Problem(404,'Resume not found.')
    return decode(row)
  }
  const folders=()=>sql('SELECT id,name,revision FROM folders WHERE user_id=? ORDER BY position,id')
  async function list(){
    const [dirs,docs]=await db.batch([folders(),sql('SELECT '+columns+',summary_json AS data FROM resumes WHERE user_id=? ORDER BY position,id')])
    return json({folders:dirs!.results,resumes:(docs!.results as Row[]).map(decode)})
  }
  function addFolder(id:string,name:string){
    return sql('INSERT INTO folders(user_id,id,name,position) SELECT ?,?,?,COALESCE(MAX(position)+1,0) FROM folders WHERE user_id=?',id,name,owner)
  }
  function insert(doc:Resume,moving=false){
    const {data,summary}=encode(doc)
    const position=moving?'MAX(position)+1':'MIN(position)-1'
    // Leave room to prepend new documents without rewriting the entire library.
    return sql('INSERT INTO resumes SELECT ?,?,?,?,COALESCE('+position+',1000000000),?,?,?,?,? FROM resumes WHERE user_id=?',
      doc.id,doc.folder,doc.title,doc.deletedAt,data,summary,doc.revision,doc.updatedAt,owner)
  }
  async function put(id:string,body:unknown){
    const {document,expected}=z.object({document:resumeSchema,expected:z.int().nonnegative()}).parse(body)
    if(document.id!==id) throw conflict()
    const doc={...document,updatedAt:Date.now(),revision:expected+1}
    if(!expected) await insert(doc).run()
    else {
      const {data,summary}=encode(doc)
      requireChange(await db.prepare('UPDATE resumes SET title=?,document_json=?,summary_json=?,revision=revision+1,updated_at=? WHERE user_id=? AND id=? AND revision=? AND deleted_at IS NULL')
        .bind(doc.title,data,summary,doc.updatedAt,owner,id,expected).run())
    }
    return json({revision:doc.revision})
  }
  async function changeFolder(id:string,body:unknown,remove:boolean){
    if(remove){
      const expected=z.object({revision}).parse(body).revision
      const result=await db.batch([
        sql('UPDATE resumes SET folder_id=NULL,revision=revision+1 WHERE user_id=? AND folder_id=? AND EXISTS (SELECT 1 FROM folders WHERE user_id=? AND id=? AND revision=?)',id,owner,id,expected),
        sql('DELETE FROM folders WHERE user_id=? AND id=? AND revision=?',id,expected)
      ])
      requireChange(result[1]!)
    } else {
      const {name,expected}=z.object({name:folder.shape.name,expected:z.int().nonnegative()}).parse(body)
      if(!expected) await addFolder(id,name).run()
      else requireChange(await db.prepare('UPDATE folders SET name=?,revision=revision+1 WHERE user_id=? AND id=? AND revision=?')
        .bind(name,owner,id,expected).run())
    }
    return json({ok:true})
  }
  async function modify(body:unknown){
    const {id,expected}=z.object({id:z.uuid(),expected:revision}).parse(body)
    const action=patch.parse(body)
    if(action.type==='purge'){
      requireChange(await sql('DELETE FROM resumes WHERE user_id=? AND id=? AND revision=? AND deleted_at IS NOT NULL',id,expected).run())
    } else if(action.type==='order'){
      const source=await get(id),target=await get(action.over)
      if(source.deletedAt!==null || target.deletedAt!==null || source.revision!==expected || id===action.over) throw conflict()
      const a=source.position,b=target.position
      // Move the entire interval atomically, guarding both endpoints.
      requireChange(await db.prepare(`UPDATE resumes SET position=CASE WHEN id=? THEN ? ELSE position+? END
        WHERE user_id=? AND position BETWEEN ? AND ? AND
        (SELECT count(*) FROM resumes WHERE user_id=? AND deleted_at IS NULL AND
        ((id=? AND position=? AND revision=?) OR (id=? AND position=?)))=2`)
        .bind(id,b,a<b?-1:1,owner,Math.min(a,b),Math.max(a,b),owner,id,a,expected,action.over,b).run())
    } else {
      const [key,value]=action.type==='move'?['folder_id',action.folder]:action.type==='rename'?['title',action.title]:
        ['deleted_at',action.type==='trash'?Date.now():null]
      const state=action.type==='restore'?'NOT NULL':'NULL'
      requireChange(await db.prepare('UPDATE resumes SET '+key+'=?,updated_at=?,revision=revision+1 WHERE user_id=? AND id=? AND revision=? AND deleted_at IS '+state)
        .bind(value,Date.now(),owner,id,expected).run())
    }
    return json({ok:true})
  }
  async function migrate(body:unknown){
    const {device}=z.object({device:z.uuid()}).parse(body)
    const item=migration.parse(body)
    const {kind,source}=item
    const checksum=await digest(JSON.stringify(source))
    const lookup=(id:string,type:string)=>sql('SELECT destination_id,content_hash FROM migrations WHERE user_id=? AND device_id=? AND source_id=? AND kind=?',device,id,type)
      .first<{destination_id:string;content_hash:string}>()
    const previous=await lookup(source.id,kind)
    if(previous){
      if(previous.content_hash!==checksum) throw conflict()
      return json({id:previous.destination_id})
    }
    const exists=await sql('SELECT id FROM '+(kind==='folder'?'folders':'resumes')+' WHERE user_id=? AND id=?',source.id).first()
    let id=exists?crypto.randomUUID():source.id
    const statements=[]
    if(item.kind==='folder'){
      const same=await sql('SELECT id FROM folders WHERE user_id=? AND name=?',item.source.name).first<{id:string}>()
      if(same) id=same.id
      else statements.push(addFolder(id,item.source.name))
    } else {
      const original=item.source.folder
      const mapped=original?(await lookup(original,'folder'))?.destination_id:null
      if(original && !mapped) throw conflict()
      statements.push(insert({...item.source,id,folder:mapped??null},true))
    }
    statements.push(sql('INSERT INTO migrations VALUES (?,?,?,?,?,?)',device,source.id,kind,id,checksum))
    await db.batch(statements)
    return json({id})
  }
  return {list,get,put,changeFolder,modify,migrate}
}
