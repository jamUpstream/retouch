import {
  PDFDocument,rgb,type PDFFont,type PDFName,PDFOperator,PDFOperatorNames,
  pushGraphicsState,popGraphicsState,beginText,endText,setFillingColor,setFontAndSize,setTextMatrix
} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { paperDimensions } from '../domain/paper'
import type { Resume } from '../domain/resume'
import { rail } from '../layout/content'
import { fontBytes } from '../layout/fonts'
import { photoSize,type Row } from '../layout/pages'
import { exportPhoto } from './photo'
import { layouts } from '../domain/templates'

function color(hex:string) {
  const n=parseInt(hex.slice(1),16)
  return rgb((n>>16)/255,((n>>8)&255)/255,(n&255)/255)
}

export async function pdf(doc:Resume,pages:Row[][]) {
  const file=await PDFDocument.create()
  file.registerFontkit(fontkit)
  file.setTitle(doc.title)
  const fonts=new Map<string,PDFFont>()
  const chars=new Map<string,Set<number>>()
  const scale=.9
  const paper=paperDimensions[doc.style.paperSize]
  const width=paper.width*scale, height=paper.height*scale
  const photo=await exportPhoto(doc)
  for(const [index,rows] of pages.entries()) {
    const page=file.addPage([width,height])
    if(index===0 && photo) {
      const inset=(doc.style.margin+photoSize)*scale
      page.drawImage(await file.embedJpg(photo),{x:width-inset,y:height-inset,width:photoSize*scale,height:photoSize*scale})
    }
    const resources=new Map<PDFFont,PDFName>()
    if(layouts[doc.template].rail) page.drawRectangle({x:0,y:0,width:rail*scale,height,color:color(doc.style.accent)})
    for(const row of rows) {
      const rect=row.decoration
      if(rect) page.drawRectangle({x:rect.x*scale,y:height-(rect.y+rect.height)*scale,
        width:rect.width*scale,height:rect.height*scale,color:color(rect.color)})
      if(!row.text) continue
      let font=fonts.get(row.key)
      if(!font) {
        // Inter's contextual plus before digits has no Unicode mapping in the PDF.
        font=await file.embedFont(await fontBytes(row.key),{features:{liga:false,kern:false,calt:false}})
        fonts.set(row.key,font)
        chars.set(row.key,new Set(font.getCharacterSet()))
      }
      const unsupported=[...row.text].find(c=>!chars.get(row.key)!.has(c.codePointAt(0)!))
      if(unsupported) throw Error(row.family+' cannot print “'+unsupported+'”. Change the text or choose DOCX or TXT.')
      const x=row.x*scale, y=height-row.y*scale
      const ink=color(row.color)
      if(row.spacing) {
        // TJ adjusts spacing in thousandths of an em while preserving selectable spaces.
        const resource=resources.get(font)??page.node.newFontDictionary(font.name,font.ref)
        resources.set(font,resource)
        const {parts,extra}=row.spacing
        const run=file.context.obj([])
        for(const [index,part] of parts.entries()) {
          if(index) run.push(file.context.obj(-1000*extra/row.size))
          run.push(font.encodeText(part))
        }
        page.pushOperators(pushGraphicsState(),beginText(),setFillingColor(ink),
          setFontAndSize(resource,row.size*scale),setTextMatrix(1,0,0,1,x,y),
          PDFOperator.of(PDFOperatorNames.ShowTextAdjusted,[run]),endText(),popGraphicsState())
      } else page.drawText(row.text,{x,y,font,size:row.size*scale,color:ink})
      if(row.underline) page.drawLine({start:{x,y:y-row.size*.1},end:{x:x+row.width*scale,y:y-row.size*.1},
        thickness:row.size*.05,color:ink})
    }
  }
  return new Blob([new Uint8Array(await file.save())],{type:'application/pdf'})
}

