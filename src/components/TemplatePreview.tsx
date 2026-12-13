import { paperDimensions } from '../domain/paper'
import { useMemo } from 'react'
import type { Template } from '../domain/templates'
import type { Resume } from '../domain/resume'
import { joinContacts } from '../domain/editor'
import { structure } from '../import/structure'
import { ReadOnlyPages } from './ResumeSheet'

function example(template:Template) {
  const doc=structure(`Mara Santos
Marketing Associate
+63 900 000 0123 | mara@example.com | Manila, Philippines
Summary
Marketing associate with four years of experience planning store launches, managing social channels and writing newsletters for independent food brands.
Experience
Marketing Associate, Kapehan Co.
2023 – Present
- Planned campaigns for six café openings across Metro Manila and coordinated launch schedules with store managers.
- Grew the newsletter from 800 to 2,400 readers in one year.
- Built a weekly report tracking orders from email and social campaigns.
Marketing Assistant, Dalisay Foods
2021 – 2023
- Wrote product descriptions and photographed seasonal menus for 12 stores.
- Coordinated tasting events with local vendors and recorded customer feedback.
Education
University of the Philippines
BA Communication Research
2021
Skills
Campaign planning, copywriting, email marketing, Google Analytics, Excel`,'Sample',template)
  const entry=doc.sections[0]!.entries[0]!
  const phone=entry.lines.find(l=>l.name==='Phone number')!
  for(const line of entry.lines.filter(l=>l.name==='Email'||l.name==='Contact line'))
    joinContacts(entry,line.id,phone.id)
  return doc
}

export function TemplatePreview({template,resume}:{template:Template;resume?:Resume}) {
  const doc=useMemo(()=>resume?{...resume,template}:example(template),[template,resume])
  const {width,height}=paperDimensions[doc.style.paperSize]
  return <span className="thumbnail" style={{aspectRatio:width/height}} aria-hidden="true"><ReadOnlyPages resume={doc} firstOnly/></span>
}
