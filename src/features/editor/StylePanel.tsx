import { paperDimensions,paperSizes,type PaperSize } from '../../domain/paper'
import { useConfirm } from '../../components/ConfirmAction'
import { toast } from '../../components/Toast'
import type { Change } from '../../domain/editor'
import { defaultStyle,type Resume } from '../../domain/resume'
import { templates } from '../../domain/templates'
import { families } from '../../layout/content'

import { choices,LineTools } from './LineTools'

const accents = [
  ['Violet',defaultStyle.accent], ['Blue','#2456B3'], ['Teal','#08736B'],
  ['Forest','#346536'], ['Plum','#863C91'], ['Rust','#A33D24'], ['Slate','#334155']
] as const

export function StylePanel({doc,change,selected,choose}:{
  doc:Resume;change:Change;selected:string;choose:(id:string)=>void
}) {
  const confirm=useConfirm()
  const items=choices(doc)
  const current=items.find(l=>l.id===selected) ?? items[0]
  const style=doc.style
  const accent=style.accent.toUpperCase()
  const custom=!accents.some(([,color])=>color===accent)
  function update(patch:Partial<typeof style>) {
    change(d=>Object.assign(d.style,patch),patch.accent?'accent':undefined)
  }
  function resetStyles() {
    change(d=>{
      d.style={...defaultStyle,paperSize:d.style.paperSize}
      for(const s of d.sections) {
        delete s.format
        for(const e of s.entries) for(const l of [...e.lines,...e.bullets]) l.format={}
      }
    })
    toast('success','Styles reset. Use Undo to restore them.')
  }
  return <div className="style-panel">
    <h2>Font and style</h2>
    <label>Template<select aria-label="Layout" value={doc.template} onChange={e=>{
      const template=e.target.value as Resume['template']
      change(d=>{d.template=template})
    }}>{templates.map(t=><option key={t}>{t}</option>)}</select></label>
    <div className="style-pair">
      <label>Font<select aria-label="Font" value={style.font} onChange={e=>update({font:e.target.value})}>
        {families.map(f=><option key={f} value={f}>{f==='Arimo'?'Arimo (Arial substitute)':f}</option>)}
      </select></label>
      <label>Size<select value={style.size} onChange={e=>update({size:+e.target.value})}>
        {[12,13,14,15,16].map(n=><option key={n}>{n}</option>)}
      </select></label>
    </div>
    <div className="style-pair equal">
      <label>Line spacing<select value={style.spacing} onChange={e=>update({spacing:+e.target.value})}>
        <option value="1.35">Tight</option><option value="1.55">Normal</option><option value="1.8">Relaxed</option>
      </select></label>
      <label>Margins<select value={style.margin} onChange={e=>update({margin:+e.target.value})}>
        <option value="40">Narrow</option><option value="56">Normal</option><option value="72">Wide</option>
      </select></label>
    </div>
    <label>Paper size<select aria-label="Paper size" value={style.paperSize} onChange={e=>update({paperSize:e.target.value as PaperSize})}>
      {paperSizes.map(size=><option key={size} value={size}>{size} · {paperDimensions[size].label}</option>)}
    </select></label>
    <div className="accent-picker" role="group" aria-label="Accent color">
      <div className="accent">Accent color <span>{accent}</span></div>
      <div className="accent-presets">
        {accents.map(([name,color])=>{
          const selected=accent===color
          return <button key={name} type="button" aria-label={name} title={name+' · '+color}
            aria-pressed={selected} onClick={()=>{if(!selected) change(d=>{d.style.accent=color})}}>
            <span style={{backgroundColor:color}} aria-hidden="true">{selected?'✓':''}</span>
          </button>
        })}
        <label className="custom-accent" title="Choose a custom accent color">
          <span aria-hidden="true" data-active={custom}>
            <i style={{backgroundColor:custom?accent:undefined}}>{custom?'':'+'}</i>
          </span>
          <input type="color" aria-label="Custom accent color" value={style.accent} onChange={e=>update({accent:e.target.value})}/>
        </label>
      </div>
    </div>
    {current && <>
      <label>Selected line<select value={current.id} onChange={e=>choose(e.target.value)}>
        {items.map((l,i)=><option key={l.id} value={l.id}>{i+1}. {l.name}{l.text?' · '+l.text.slice(0,38):''}</option>)}
      </select></label>
      <LineTools {...{doc,change,current}}/>
    </>}
    <div>
      <button type="button" aria-haspopup="dialog" onClick={()=>confirm({
        title:'Reset all styles?',
        description:'This restores the default font, size, spacing, margins and accent color and clears custom line formatting. Your text and template stay the same.',
        action:'Reset all styles',
        onConfirm:resetStyles
      })}>Reset all styles</button>
    </div>
  </div>
}
