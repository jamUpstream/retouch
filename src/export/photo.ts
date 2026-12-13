import type { Resume } from '../domain/resume'

// Flatten the circular mask against the white page for consistent PDF and Word output.
export async function exportPhoto(doc:Resume) {
  if(doc.template!=='Photo' || !doc.photo) return
  if(doc.photoShape!=='Circle') return doc.photo
  const image=new Image()
  image.src=doc.photo
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=image.naturalWidth
  const ctx=canvas.getContext('2d')!
  const r=canvas.width/2
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.arc(r,r,r,0,Math.PI*2)
  ctx.clip()
  ctx.drawImage(image,0,0)
  return canvas.toDataURL('image/jpeg',.95)
}
