import { templates, type Template } from '../domain/templates'

export const zoomLevels = [70,80,90,100,110,120,130,140,150]
export const interfaceSizes = ['compact','standard','large'] as const
// Keep the stored keys stable so existing users retain their chosen dimensions.
export const sizeLabels = {compact:'Standard',standard:'Comfortable',large:'Large'}
export type Preferences = {
  interfaceSize: typeof interfaceSizes[number]
  theme: 'light' | 'dark' | 'system'
  reducedMotion: boolean
  template: Template
  zoom: number
}

export function preferences(): Preferences {
  const defaults: Preferences = {theme:'light',interfaceSize:'compact',reducedMotion:false,template:'Column',zoom:100}
  try {
    const theme = localStorage.getItem('retouch.theme')
    const size = localStorage.getItem('retouch.interfaceSize')
    const template = localStorage.getItem('retouch.template')
    const zoom = Number(localStorage.getItem('retouch.zoom'))
    return {
      interfaceSize: interfaceSizes.find(s=>s===size) ?? defaults.interfaceSize,
      theme: theme==='dark' || theme==='system' ? theme : 'light',
      reducedMotion: localStorage.getItem('retouch.reducedMotion')==='true',
      template: templates.find(t=>t===template) ?? 'Column',
      zoom: zoomLevels.includes(zoom) ? zoom : 100
    }
  } catch { return defaults }
}

export function reduceMotion() {
  return document.documentElement.dataset.motion==='reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches
}
