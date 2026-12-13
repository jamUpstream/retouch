import { paperDimensions } from '../domain/paper'
import type { Resume } from '../domain/resume'
import { alignment,appearance,content,heading,headingTint } from './content'
import { layouts } from '../domain/templates'

type Face = ReturnType<typeof appearance>
export type Row = Face & {
  text:string; x:number; y:number; width:number; id:string
  spacing?:{parts:string[];extra:number}
  decoration?:{x:number;y:number;width:number;height:number;color:string}
}
export type Measure = (face:Face,text:string)=>number

export function browserMeasure():Measure {
  const ctx=document.createElement('canvas').getContext('2d')!
  ctx.fontKerning='none'
  return (face,text)=>{
    ctx.font=face.size+'px "'+face.key+'"'
    return ctx.measureText(text).width
  }
}

export function wrap(text:string,width:number,measure:(s:string)=>number) {
  const rows:string[]=[]
  for(const paragraph of text.normalize().split(/\r\n?|\n/)) {
    let line=''
    for(const word of paragraph.trim().split(/\s+/)) {
      if(line && measure(line+' '+word)<=width) {line+=' '+word;continue}
      if(line) rows.push(line)
      line=''
      if(measure(word)<=width) line=word
      else for(const c of word) {
        if(line && measure(line+c)>width) {rows.push(line);line=''}
        line+=c
      }
    }
    rows.push(line)
  }
  return rows
}

// Two inches at 80 layout units per inch.
export const photoSize=160
export const photoSpace=photoSize+24

export function paginate(doc:Resume,measure:Measure,placeholder=false) {
  const layout=layouts[doc.template]
  const {margin}=doc.style
  const paper=paperDimensions[doc.style.paperSize]
  const bottom=paper.height-margin
  const pages:Row[][]=[]
  let page:Row[]=[]
  let y=margin
  let besidePhoto=doc.template==='Photo' && !!(doc.photo || placeholder)
  function advance() {
    if(page.length) pages.push(page)
    page=[]
    y=margin
  }
  function rows(l:{id:string;name:string;text:string;format?:Parameters<typeof appearance>[2]}) {
    const face=appearance(doc.style,l.name,l.format,doc.template)
    const align=alignment(doc,l.name,l.format)
    const label=l.name===heading
    const bullet=l.name==='Bullet'
    const offset=bullet?measure(face,'• '):0
    const width=paper.width-2*margin-(besidePhoto?photoSpace:0)
    const source=label?l.text.toUpperCase():l.text
    return source.split(/\r\n?|\n/).flatMap((paragraph,p)=>{
      const wrapped=wrap(paragraph,width-offset,t=>measure(face,t))
      return wrapped.map((value,i):Row=>{
        const first=!p && !i
        const prefix=bullet && first?'• ':''
        const text=prefix+value
        const w=measure(face,text)
        const x=margin+(align==='center'?(width-w)/2:first?0:offset)
        const row:Row={...face,id:l.id,text,width:w,x,y:0}
        // Expand real word gaps only. Keep manual breaks and the bullet indent intact.
        if(face.justify && i<wrapped.length-1 && value.includes(' ')) {
          const parts=value.split(/(?<= )/)
          parts[0]=prefix+parts[0]
          const extra=(margin+width-x-w)/(parts.length-1)
          if(extra>0) {
            row.spacing={parts,extra}
            row.width=margin+width-x
          }
        }
        return row
      })
    })
  }
  function put(row:Row) {
    if(y+row.height>bottom) advance()
    if(row.decoration) row.decoration.y+=y
    page.push({...row,y:y+row.height/2+row.size*.34})
    y+=row.height
  }
  for(const section of content(doc)) {
    if(section.breakBefore) advance()
    const labels=section.label?rows(section.label):[]
    labels.forEach((row,i)=>{
      if(layout.band || (layout.rule && i===labels.length-1)) {
        row.decoration={x:margin,y:layout.band?0:row.height,width:paper.width-2*margin,
          height:layout.band?row.height:1,color:layout.band?headingTint(doc.style.accent):doc.style.accent}
      }
    })
    const labelHeight=labels.reduce((n,r)=>n+r.height,0)
    section.entries.forEach((entry,index)=>{
      const body=entry.flatMap(rows)
      const gap=page.length?(index?layout.entryGap:layout.sectionGap):0
      const total=body.reduce((n,r)=>n+r.height,0)
      const header=index || !labels.length?0:labelHeight+layout.headingGap
      const needed=total+header<=bottom-margin?total:body[0]!.height
      if(y+gap+header+needed>bottom) advance()
      else y+=gap
      if(!index && labels.length) {
        labels.forEach(put)
        y+=layout.headingGap
      }
      body.forEach(put)
    })
    if(besidePhoto && !pages.length) y=Math.max(y,margin+photoSize)
    besidePhoto=false
  }
  advance()
  return pages
}

