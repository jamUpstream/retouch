export const templates = ['Column', 'Centre', 'Sidebar', 'Classic', 'Compact', 'Modern', 'Photo'] as const
export type Template = typeof templates[number]

const base={
  centerIdentity:false,centerHeadings:false,nameScale:2.75,boldName:false,
  sectionGap:18,entryGap:10,headingGap:5,rule:false,band:false,rail:false
}
export const layouts={
  Column:{...base,description:'Left aligned with accent headings'},
  Centre:{...base,centerIdentity:true,centerHeadings:true,description:'Centered name and section headings'},
  Sidebar:{...base,rail:true,description:'A slim accent along the left edge'},
  Classic:{...base,centerIdentity:true,nameScale:2.15,boldName:true,rule:true,headingGap:8,description:'Centered contact details and ruled headings'},
  Compact:{...base,nameScale:1.85,boldName:true,sectionGap:10,entryGap:5,headingGap:2,description:'Tighter spacing for longer work histories'},
  Modern:{...base,nameScale:2.5,boldName:true,band:true,sectionGap:20,headingGap:8,description:'Accent name and shaded section headings'},
  Photo:{...base,nameScale:2.2,boldName:true,description:'Optional 2 × 2 inch photo, square or circular'}
}

export function selectedTemplate(query: string, fallback: Template = 'Column') {
  const choice = new URLSearchParams(query).get('template')
  return templates.find(name => name === choice) ?? fallback
}
