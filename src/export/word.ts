import { AlignmentType, BorderStyle, Document, Packer, Paragraph, TextRun, ImageRun,
  HorizontalPositionRelativeFrom, HorizontalPositionAlign, VerticalPositionRelativeFrom, VerticalPositionAlign, TextWrappingType } from 'docx'
import { exportPhoto } from './photo'
import { paperDimensions } from '../domain/paper'
import type { Resume } from '../domain/resume'
import { alignment,appearance,content,heading,headingTint } from '../layout/content'
import { layouts } from '../domain/templates'
const twips=(n:number)=>Math.round(n*18)

export async function word(doc:Resume) {
  const layout=layouts[doc.template]
  const children:Paragraph[]=[]
  const photo=await exportPhoto(doc)
  const portrait=photo?new ImageRun({
    type:'jpg',data:photo,transformation:{width:192,height:192},
    floating:{
      horizontalPosition:{relative:HorizontalPositionRelativeFrom.MARGIN,align:HorizontalPositionAlign.RIGHT},
      verticalPosition:{relative:VerticalPositionRelativeFrom.MARGIN,align:VerticalPositionAlign.TOP},
      wrap:{type:TextWrappingType.SQUARE},margins:{left:274320,bottom:137160}
    }
  }):undefined
  for(const s of content(doc)) {
    const manual=children.length>0 && s.breakBefore
    const label=s.label?[s.label]:[]
    const items=[...label,...s.entries.flat()]
    const starts=new Set(s.entries.slice(1).map(e=>e[0]!.id))
    items.forEach((line,i)=>{
      const title=line.name===heading
      const face=appearance(doc.style,line.name,line.format,doc.template)
      const align=alignment(doc,line.name,line.format)
      children.push(new Paragraph({
        alignment:align==='justify'?AlignmentType.JUSTIFIED:align==='center'?AlignmentType.CENTER:AlignmentType.LEFT,
        pageBreakBefore:manual && i===0,
        keepNext:title,
        outlineLevel:title?0:undefined,
        border:layout.rail?{left:{style:BorderStyle.SINGLE,color:doc.style.accent.slice(1),size:24,space:12}}:
          title && layout.rule?{bottom:{style:BorderStyle.SINGLE,color:doc.style.accent.slice(1),size:7,space:1}}:undefined,
        shading:title && layout.band?{fill:headingTint(doc.style.accent).slice(1)}:undefined,
        spacing:{before:twips(starts.has(line.id)?layout.entryGap:title?layout.sectionGap:0),
          after:title?twips(layout.headingGap):0,line:Math.round(240*face.height/face.size)},
        bullet:line.name==='Bullet'?{level:0}:undefined,
        children:[...(!children.length && portrait?[portrait]:[]),...line.text.split(/\r\n?|\n/).map((text,index)=>new TextRun({
          text:title?text.toUpperCase():text,break:index?1:undefined,font:face.family,
          size:Math.round(face.size*1.8),color:face.color.slice(1),bold:face.bold,italics:face.italic,
          underline:face.underline?{}:undefined
        }))]
      }))
    })
  }
  const paper=paperDimensions[doc.style.paperSize]
  const margin=twips(doc.style.margin)
  return Packer.toBlob(new Document({title:doc.title,compatibility:{doNotExpandShiftReturn:true},sections:[{properties:{
    page:{size:{width:twips(paper.width),height:twips(paper.height)},margin:{top:margin,bottom:margin,left:margin,right:margin}}
  },children}]}))
}

