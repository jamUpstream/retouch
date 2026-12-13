// Layout uses 80 units per inch. Keep metric dimensions exact until export.
export const paperSizes = ['Letter','A4','Legal','Long Bond'] as const
export type PaperSize = typeof paperSizes[number]
export const paperDimensions = {
  Letter: {width:680, height:880, label:'8.5 × 11 in'},
  A4: {width:210*80/25.4, height:297*80/25.4, label:'210 × 297 mm'},
  Legal: {width:680, height:1120, label:'8.5 × 14 in'},
  'Long Bond': {width:680, height:1040, label:'8.5 × 13 in'}
}
