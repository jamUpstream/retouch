import { z } from 'zod'
import { duplicateResume, resumeSchema, type Resume } from './resume'

const folderSchema = z.object({ id: z.uuid(), name: z.string().trim().min(1).max(50), revision:z.int().positive().optional() })
export const librarySchema = z.object({
  folders: z.array(folderSchema), resumes: z.array(resumeSchema)
})
export type Library = z.infer<typeof librarySchema>
export type Action =
  | { type: 'create'; resume: Resume }
  | { type: 'edit'; id: string; revision: number; document: Resume }
  | { type: 'folder'; name: string }
  | { type: 'deleteFolder'; id:string; revision?:number }
  | { type: 'rename'; id: string; title: string }
  | { type: 'move'; id: string; folder: string | null }
  | { type: 'order'; id: string; over: string }
  | { type: 'purge'; id: string; revision: number }
  | { type: 'duplicate' | 'trash' | 'restore'; id: string }

export function emptyLibrary(): Library {
  return { folders: ['Job applications','Drafts'].map(name => ({ id: crypto.randomUUID(), name })), resumes: [] }
}

export function filterResumes(data: Library, folder: string, query = '') {
  const term = query.trim().toLowerCase()
  return data.resumes.filter(item =>
    (folder === 'trash' ? item.deletedAt !== null : item.deletedAt === null && (folder === 'all' || folder === item.folder))
    && [item.title,item.target].some(text => text.toLowerCase().includes(term)))
}

export function updateLibrary(current: Library, action: Action): Library {
  const { resumes, folders } = structuredClone(current)
  const hasFolder = (id: string | null) => id === null || folders.some(folder => folder.id === id)
  if (action.type === 'folder') {
    const name = action.name.trim()
    if (['all resumes','trash', ...folders.map(f => f.name.toLowerCase())].includes(name.toLowerCase()))
      throw new Error('Choose a different folder name.')
    folders.push({ id: crypto.randomUUID(), name })
  } else if (action.type === 'deleteFolder') {
    const index=folders.findIndex(f=>f.id===action.id)
    if(index<0) throw Error('Folder no longer exists. Refresh the library.')
    folders.splice(index,1)
    for(const resume of resumes){
      if(resume.folder!==action.id) continue
      resume.folder=null
      resume.revision++
    }
  } else if (action.type === 'create') {
    if (resumes.some(r => r.id === action.resume.id)) return current
    if (!hasFolder(action.resume.folder)) throw new Error('Folder no longer exists.')
    resumes.unshift(action.resume)
  } else {
    const index = resumes.findIndex(r => r.id === action.id)
    const item = resumes[index]
    const inTrash=action.type==='restore' || action.type==='purge'
    if (!item || (item.deletedAt !== null) !== inTrash) throw new Error('This resume changed. Refresh the library.')
    switch (action.type) {
      case 'edit':
        if (item.revision !== action.revision) throw new Error('This resume changed in another tab. Save a copy to keep both versions.')
        item.title = action.document.title
        item.sections = action.document.sections
        item.template = action.document.template
        item.photo = action.document.photo
        item.photoShape = action.document.photoShape
        item.style = action.document.style
        break
      case 'rename': item.title = action.title.trim(); break
      case 'duplicate': resumes.splice(index + 1, 0, duplicateResume(item)); break
      case 'trash': item.deletedAt = Date.now(); break
      case 'restore': item.deletedAt = null; break
      case 'purge':
        if(item.revision!==action.revision) throw new Error('This resume changed. Refresh the library.')
        resumes.splice(index,1)
        break
      case 'move':
        if (!hasFolder(action.folder)) throw new Error('Folder no longer exists.')
        item.folder = action.folder
        break
      case 'order': {
        const to = resumes.findIndex(r => r.id === action.over && r.deletedAt === null)
        if (to === -1) return current
        resumes.splice(index, 1)
        resumes.splice(to, 0, item)
        break
      }
    }
    if (action.type !== 'duplicate' && action.type !== 'order' && action.type !== 'purge') {
      item.updatedAt = Date.now()
      item.revision++
    }
  }
  resumes.forEach((r, i) => {
    if (r.position !== i) r.revision++
    r.position = i
  })
  return librarySchema.parse({ folders, resumes })
}
