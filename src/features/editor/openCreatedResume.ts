import { toast } from '../../components/Toast'

// Carry only the new document ID and action across the full-page navigation.
const key = 'retouch.created'

export function openCreatedResume(id:string, action:'create'|'copy') {
  try { sessionStorage.setItem(key,action+':'+id) } catch { /* Storage is optional for feedback. */ }
  location.replace('/editor/'+id)
}

export function confirmCreation(id:string) {
  try {
    const pending=sessionStorage.getItem(key)
    if (pending!=='create:'+id && pending!=='copy:'+id) return
    sessionStorage.removeItem(key)
    toast('success',pending==='copy:'+id?'Copy saved.':'Resume created.')
  } catch { /* The editor still works without session storage. */ }
}
