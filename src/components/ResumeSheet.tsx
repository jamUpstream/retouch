import { useEffect,useMemo,useState } from 'react'
import { paperDimensions,type PaperSize } from '../domain/paper'
import { layouts } from '../domain/templates'
import type { Resume } from '../domain/resume'
import { rail } from '../layout/content'
import { loadFonts } from '../layout/fonts'
import { browserMeasure,paginate,photoSize,type Row } from '../layout/pages'

export function ResumeSheet({rows,sidebar,edit,index:i,portrait,paperSize}:{
  paperSize:PaperSize;
  rows:Row[]; sidebar?:string; edit?:(id:string)=>void; index:number; portrait?:Resume
}) {
  const {width,height}=paperDimensions[paperSize]
  return <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-label={'Page '+(i+1)}>
      {sidebar && <rect width={rail} height={height} fill={sidebar}/>}
      {portrait && i===0 && <g transform={`translate(${width-portrait.style.margin-photoSize} ${portrait.style.margin})`}>
        {portrait.photo?<image href={portrait.photo} width={photoSize} height={photoSize}
          style={{clipPath:portrait.photoShape==='Circle'?'circle(50%)':undefined}}/>:
          <g><rect width={photoSize} height={photoSize} fill="#eeeaf9"/>
            <circle cx="80" cy="60" r="30" fill="#b9adde"/>
            <path d="M20 160a60 60 0 0 1 120 0" fill="#b9adde"/></g>}
      </g>}
      {rows.map((r,j)=><g key={j} onClick={edit?()=>edit(r.id):undefined}>
        {r.decoration && <rect x={r.decoration.x} y={r.decoration.y} width={r.decoration.width} height={r.decoration.height} fill={r.decoration.color}/>}
        <text x={r.x} y={r.y} fill={r.color} textLength={r.width || undefined} lengthAdjust="spacingAndGlyphs" fontFamily={r.key} fontSize={r.size}
          style={{fontKerning:'none',fontVariantLigatures:'none',whiteSpace:'pre'}}>
          {r.spacing?r.spacing.parts.map((part,k)=><tspan key={k} dx={k?r.spacing!.extra:0}>{part}</tspan>):r.text}
        </text>
        {r.underline && <path d={'M'+r.x+' '+(r.y+r.size/9)+'h'+r.width} stroke={r.color} strokeWidth={r.size/18}/>}
      </g>)}
    </svg>
}

export function ReadOnlyPages({resume,firstOnly=false}:{resume:Resume;firstOnly?:boolean}) {
  const [loaded,setLoaded]=useState('')
  useEffect(()=>{
    let live=true
    loadFonts(resume.style).then(()=>{if(live)setLoaded(resume.style.font)})
      .catch(()=>{if(live)setLoaded('error')})
    return ()=>{live=false}
  },[resume.style.font])
  const pages=useMemo(()=>loaded===resume.style.font?paginate(resume,browserMeasure(),firstOnly):[],[loaded,resume,firstOnly])
  if(loaded==='error') return <span>Preview unavailable</span>
  if(!loaded) return null
  if(!pages.length) return <span>No visible text yet</span>
  return (firstOnly?pages.slice(0,1):pages).map((rows,i)=>
    <ResumeSheet paperSize={resume.style.paperSize} key={i} index={i} rows={rows} portrait={resume.template==='Photo' && (resume.photo || firstOnly)?resume:undefined}
      sidebar={layouts[resume.template].rail?resume.style.accent:undefined}/>)
}
