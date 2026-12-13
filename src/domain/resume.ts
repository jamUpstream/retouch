import { paperSizes } from './paper'
import { z } from 'zod'
import { templates, type Template } from './templates'

export const levels = ['First job', 'A few years in', 'Changing careers'] as const
export const kinds = ['Personal info','Summary','Experience','Education','Skills','Projects','Certifications','Custom'] as const
const node = z.object({ id: z.uuid(), visible: z.boolean() })
const line = node.extend({
  joinPrevious: z.boolean().optional(),
  name: z.string().max(80), text: z.string().max(20000),
  format: z.object({
    bold: z.boolean().optional(), italic: z.boolean().optional(),
    underline: z.boolean().optional(), center: z.boolean().optional(), justify: z.boolean().optional(), size: z.number().min(8).max(72).optional()
  })
})
const entry = node.extend({ lines: z.array(line), bullets: z.array(line) })
const section = node.extend({
  type: z.enum(kinds), heading: z.string().max(120), format: line.shape.format.optional(),
  pageBreak: z.boolean(), entries: z.array(entry)
})
export const resumeSchema = z.object({
  schemaVersion: z.literal(1), id: z.uuid(), title: z.string().trim().min(1).max(120),
  target: z.string().max(100), level: z.enum(levels).nullable(),
  photo: z.string().max(1000000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/).optional(),
  photoShape: z.enum(['Square','Circle']).optional(),
  template: z.enum(templates), folder: z.uuid().nullable(), position: z.int().nonnegative(),
  deletedAt: z.int().nullable(), updatedAt: z.int(), revision: z.int().positive(),
  style: z.object({
    paperSize: z.enum(paperSizes).default('Letter'),
    font: z.string().max(60), size: z.number().min(8).max(24), spacing: z.number().min(1).max(3),
    margin: z.number().min(0).max(120), accent: z.string().regex(/^#[0-9a-f]{6}$/i)
  }),
  sections: z.array(section)
})
export type Resume = z.infer<typeof resumeSchema>
export type Section = Resume['sections'][number]
export type Entry = Section['entries'][number]
export type Line = Entry['lines'][number]
export type Setup = { target: string; level: Resume['level']; template: Template; talk: string }

function newNode() {
  return { id: crypto.randomUUID(), visible: true }
}

export function newLine(name: string, text = ''): Line {
  return { ...newNode(), name, text, format: {} }
}

export const contactNames = ['Phone number','Email','LinkedIn','Website','Contact line']

export function lineRows(lines:Line[]) {
  const rows:Line[][]=[]
  for(const line of lines) {
    const prev=rows.at(-1)
    if(prev && line.joinPrevious && contactNames.includes(line.name) && contactNames.includes(prev[0]!.name))
      prev.push(line)
    else rows.push([line])
  }
  return rows
}

// Keep free-form contact details intact when opening resumes from earlier versions.
export function withContactFields(resume: Resume): Resume {
  const doc = structuredClone(resume)
  for (const section of doc.sections) {
    if (section.type !== 'Personal info') continue
    for (const entry of section.entries) {
      const missing = contactNames.filter(name=>!entry.lines.some(line=>line.name===name))
      const legacy = entry.lines.findIndex(line=>line.name==='Contact line')
      entry.lines.splice(legacy<0 ? entry.lines.length : legacy,0,...missing.map(name=>newLine(name)))
    }
  }
  return doc
}

export function newEntry(type: Section['type'], target = '', talk = ''): Entry {
  const fields = {
    'Personal info': ['Full name','Job title',...contactNames],
    Summary: ['Summary'], Experience: ['Role and company','Dates'],
    Education: ['School','Degree','Dates'], Skills: ['Skills'],
    Projects: ['Project name','Description','Link'], Certifications: ['Certification','Issuer','Dates'],
    Custom: ['Title','Description']
  }
  return {
    ...newNode(),
    lines: fields[type].map(name => newLine(name, name === 'Job title' ? target : '')),
    bullets: type === 'Experience' ? talk.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>newLine('Bullet',s)) : []
  }
}

export function newSection(type: Section['type'], target = '', talk = ''): Section {
  return { ...newNode(), type, heading: type, pageBreak: false, entries: [newEntry(type,target,talk)] }
}

export const defaultStyle = { paperSize: 'Letter' as const, font: 'Newsreader + Inter', size: 14, spacing: 1.55, margin: 56, accent: '#6D4AE0' }

export function createResume(setup: Setup, folder: string | null = null): Resume {
  const target = setup.target.trim()
  const order: Section['type'][] = ['Personal info','Summary']
  if (setup.level === 'First job') order.push('Education','Skills','Experience')
  else if (setup.level === 'Changing careers') order.push('Skills','Experience','Education')
  else order.push('Experience','Education','Skills')
  return resumeSchema.parse({
    schemaVersion: 1, id: crypto.randomUUID(), title: target || 'Untitled resume',
    target, level: setup.level, template: setup.template, folder, position: 0,
    deletedAt: null, updatedAt: Date.now(), revision: 1,
    style: defaultStyle,
    sections: order.map(type => newSection(type,target,setup.talk))
  })
}

export function duplicateNode<T extends Section | Entry | Line>(node: T): T {
  const copy = { ...node, id: crypto.randomUUID() }
  if ('entries' in copy) copy.entries = copy.entries.map(duplicateNode)
  if ('lines' in copy) {
    copy.lines = copy.lines.map(duplicateNode)
    copy.bullets = copy.bullets.map(duplicateNode)
  }
  if ('format' in copy) copy.format = { ...copy.format }
  return copy
}

export function duplicateResume(original: Resume): Resume {
  const copy = structuredClone(original)
  copy.id = crypto.randomUUID()
  copy.title = original.title.slice(0,113) + ' (copy)'
  copy.updatedAt = Date.now()
  copy.revision = 1
  copy.deletedAt = null
  copy.sections = original.sections.map(duplicateNode)
  return copy
}
