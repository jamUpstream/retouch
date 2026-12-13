import { useRef, useState } from 'react'
import { useConfirm } from '../../components/ConfirmAction'
import { TrashIcon } from '../../components/TrashIcon'
import { toast } from '../../components/Toast'
import type { Change } from '../../domain/editor'
import type { Resume } from '../../domain/resume'
import { photoSize } from '../../layout/pages'

async function cropPhoto(file:File) {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024)
    throw Error('Choose a JPG, PNG or WebP image up to 10 MB.')
  const image=await createImageBitmap(file)
  try {
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=600
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='white'
    ctx.fillRect(0,0,600,600)
    const size=Math.min(image.width,image.height)
    ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,600,600)
    return canvas.toDataURL('image/jpeg',.9)
  } finally {image.close()}
}

export function usePhoto(doc:Resume,change:Change) {
  const input=useRef<HTMLInputElement>(null)
  const [busy,setBusy]=useState(false)
  const confirm=useConfirm()
  if(doc.template!=='Photo') return {}
  const shape=doc.photoShape??'Square'
  const label=busy?'Loading photo…':doc.photo?'Replace photo':'Upload photo'
  const pick=()=>input.current?.click()
  async function upload(file:File) {
    setBusy(true)
    try {
      const photo=await cropPhoto(file)
      change(d=>{d.photo=photo})
      toast('success','Photo added.')
    } catch(error) {
      toast('error',error instanceof DOMException?'Could not read this image. Try another photo.':(error as Error).message)
    } finally {setBusy(false)}
  }
  const controls=<div className="photo-controls">
    <input hidden type="file" accept="image/jpeg,image/png,image/webp" ref={input} onChange={e=>{
      const file=e.target.files?.[0]
      e.target.value=''
      if(file) void upload(file)
    }}/>
    <div>
      {doc.photo && <img src={doc.photo} alt="" width="44" height="44" style={{borderRadius:shape==='Circle'?'50%':0}}/>}
      <strong>Photo · 2 × 2 in</strong>
      <button disabled={busy} onClick={pick}>{label}</button>
      {doc.photo && <button disabled={busy} aria-label="Remove photo" title="Remove photo" onClick={()=>confirm({
        title:'Remove photo?',description:'This removes the photo from this resume.',action:'Remove photo',
        onConfirm:()=>change(d=>{delete d.photo})
      })}><TrashIcon/></button>}
    </div>
    <div className="segments" role="group" aria-label="Photo shape">
      {(['Square','Circle'] as const).map(value=><button key={value} aria-pressed={shape===value}
        onClick={()=>change(d=>{d.photoShape=value})}>{value}</button>)}
    </div>
    <small>Center crop · JPG, PNG or WebP up to 10 MB</small>
  </div>
  const slot=<button className="photo-slot" aria-label={label} title={label} disabled={busy} onClick={pick}
    style={{top:doc.style.margin,right:doc.style.margin,width:photoSize,height:photoSize,borderRadius:shape==='Circle'?'50%':0}}>
    {doc.photo?<img alt="" src={doc.photo}/>:<span><b aria-hidden="true">+</b>{label}</span>}
  </button>
  return {controls,slot}
}
