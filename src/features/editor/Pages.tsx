import type { PaperSize } from '../../domain/paper'
import type { Row } from '../../layout/pages'
import { ResumeSheet } from '../../components/ResumeSheet'

export function Pages({pages,sidebar,edit,scale,paperSize}:{paperSize:PaperSize;scale:number;pages?:Row[][];sidebar?:string;edit:(id:string)=>void}) {
  if(!pages) return <p role="status">Preparing pages…</p>
  if(!pages.length) return <p>Add visible text to preview your resume.</p>
  return pages.map((rows,i)=><div className="sheet" key={i}>
    <ResumeSheet paperSize={paperSize} index={i} rows={rows} sidebar={sidebar} edit={edit}/>
    <small style={{fontSize:13/scale}}>Page {i+1} of {pages.length}</small>
  </div>)
}

