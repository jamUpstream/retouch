import { contactNames, lineRows, type Entry, type Line, type Resume, type Section } from './resume'

export function joinContacts(entry:Entry,from:string,to:string) {
  const rows=lineRows(entry.lines)
  const source=rows.find(row=>row[0]!.id===from)
  const target=rows.find(row=>row[0]!.id===to)
  if(!source || !target || source===target || !contactNames.includes(source[0]!.name) || !contactNames.includes(target[0]!.name)) return
  source[0]!.joinPrevious=true
  for(const line of source) line.format={...target[0]!.format}
  target.push(...source)
  entry.lines=rows.filter(row=>row!==source).flat()
}

export type History = {
  current: Resume
  past: Resume[]
  future: Resume[]
  group?: string
  time?: number
}
export type Change = (mutate: (draft: Resume) => void, group?: string) => void
export type Command = { type: 'undo' | 'redo' } | { type: 'change'; mutate: Parameters<Change>[0]; group?: string; time: number }

export function historyReducer(state: History, action: Command): History {
  const { past, current, future } = state
  if (action.type === 'change') {
    const next = structuredClone(current)
    action.mutate(next)
    const merge = action.group && action.group === state.group && action.time - (state.time ?? 0) < 900
    return { current: next, past: merge ? past : [...past.slice(-79),current], future: [], group: action.group, time: action.time }
  }
  if (action.type === 'undo' && past.length)
    return { current: past.at(-1)!, past: past.slice(0,-1), future: [current,...future] }
  if (action.type === 'redo' && future.length)
    return { current: future[0]!, past: [...past,current], future: future.slice(1) }
  return state
}

export function getSection(doc: Resume, id: string) {
  return doc.sections.find(s => s.id === id)!
}

export function getEntry(doc: Resume, sid: string, id: string) {
  return getSection(doc,sid).entries.find(e => e.id === id)!
}

export function updateText(doc: Resume, id: string, value: string) {
  for (const s of doc.sections) {
    if (s.id === id) { s.heading = value; return }
    for (const e of s.entries) {
      const field = [...e.lines,...e.bullets].find(l => l.id === id)
      if (field) { field.text = value; field.visible=true; return }
    }
  }
}

export function deleteLine(doc:Resume,id:string) {
  for(const section of doc.sections) for(const entry of section.entries) {
    const bullet=entry.bullets.findIndex(l=>l.id===id)
    if(bullet>=0) {
      entry.bullets.splice(bullet,1)
      return
    }
    const field=entry.lines.find(l=>l.id===id)
    if(!field) continue
    // Keep the empty input available in Blocks. Re-entering text restores it.
    field.visible=false
    field.text=''
    return
  }
}

export function toggleResumeJustify(doc:Resume) {
  const targets:(Line|Section)[]=[]
  for(const section of doc.sections) {
    if(!section.visible) continue
    if(section.type!=='Personal info') targets.push(section)
    for(const entry of section.entries) {
      if(entry.visible) targets.push(...[...entry.lines,...entry.bullets].filter(l=>l.visible))
    }
  }
  const justify=!targets.every(t=>t.format?.justify)
  for(const target of targets) target.format={...target.format,justify}
}

export function moveNode<T extends Section | Entry | Line>(items: T[], id: string, over: string) {
  const from = items.findIndex(item => item.id === id)
  const to = items.findIndex(item => item.id === over)
  if (from >= 0 && to >= 0 && from !== to) items.splice(to,0,items.splice(from,1)[0]!)
}

export function strength(doc: Resume) {
  const fields = doc.sections.filter(s => s.visible).flatMap(s =>
    s.entries.filter(e => e.visible).flatMap(e => [...e.lines,...e.bullets]
      .filter(l => l.visible && l.text.trim()).map(l => ({type:s.type,name:l.name}))))
  const checks: [Section['type'],string,string][] = [
    ['Personal info','Full name','Add your name'], ['Personal info','Job title','Add a job title'],
    ['Personal info','Email','Add contact details'], ['Summary','Summary','Write a summary'],
    ['Experience','Role and company','Add a role'], ['Experience','Bullet','Describe your work'],
    ['Education','School','Add education'], ['Skills','Skills','List your skills']
  ]
  const missing = checks.filter(([type,name]) => !fields.some(f =>
    f.type === type && (name === 'Email' ? contactNames.includes(f.name) : f.name === name)))
  return { score: Math.round(100 * (1 - missing.length / checks.length)), next: missing[0] }
}
