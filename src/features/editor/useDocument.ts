import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { historyReducer, type Change } from '../../domain/editor'
import { duplicateResume, type Resume } from '../../domain/resume'
import { storageMessage } from '../../storage/guest'
import { library,clearPending } from '../../storage/account'
import { toast } from '../../components/Toast'
import { openCreatedResume } from './openCreatedResume'

export function useDocument(initial: Resume,pending=false) {
  const [history, dispatch] = useReducer(historyReducer, {current: initial, past: [], future: []})
  const [status,setStatus] = useState('Saved')
  const [error,setError] = useState('')
  const revision = useRef(initial.revision)
  const last = useRef(pending?null:initial)
  const latest = useRef(initial)
  const writing = useRef<Promise<boolean> | null>(null)
  const change: Change = (mutate,group) => dispatch({type:'change',mutate,group,time:Date.now()})
  const flush = useCallback(() => {
    if (writing.current) return writing.current
    if (last.current === latest.current) return Promise.resolve(true)
    writing.current = (async () => {
      try {
        setStatus('Saving…')
        while (last.current !== latest.current) {
          const doc = latest.current
          await library({type:'edit',id:doc.id,revision:revision.current,document:doc})
          revision.current++
          last.current = doc
        }
        setError('')
        setStatus('Saved')
        return true
      } catch (err) {
        setStatus('Unsaved')
        const message=storageMessage(err)
        setError(message)
        toast('error',message)
        return false
      } finally { writing.current = null }
    })()
    return writing.current
  },[])
  const saveNow=useCallback(async ()=>{
    if(await flush()) toast('success','Resume saved.')
  },[flush])
  useLayoutEffect(() => {
    latest.current = history.current
    if (last.current === history.current && !writing.current) {
      setStatus('Saved')
      setError('')
      return
    }
    setStatus('Saving…')
    const timer = window.setTimeout(flush, 280)
    return () => clearTimeout(timer)
  },[history.current,flush])

  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing) return
      const key = e.key.toLowerCase()
      if (!['z','y','s'].includes(key) || e.defaultPrevented || document.querySelector('dialog[open]')) return
      e.preventDefault()
      if (key === 's') void saveNow()
      else dispatch({type: key === 'y' || e.shiftKey ? 'redo' : 'undo'})
    }
    function hide() { if (document.hidden) void flush() }
    function leaving(e: BeforeUnloadEvent) {
      if (last.current !== latest.current || writing.current) {
        void flush()
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('keydown',keys)
    document.addEventListener('visibilitychange',hide)
    window.addEventListener('beforeunload',leaving)
    return () => {
      window.removeEventListener('keydown',keys)
      document.removeEventListener('visibilitychange',hide)
      window.removeEventListener('beforeunload',leaving)
    }
  },[flush,saveNow])

  async function saveCopy() {
    const original = latest.current
    const resume = duplicateResume(original)
    try {
      await library({type:'create',resume})
      if (original !== latest.current) {
        const message='Copy saved. Newer changes are still unsaved.'
        setError(message)
        toast('error',message)
        return
      }
      last.current = original
      await clearPending(original.id)
      openCreatedResume(resume.id,'copy')
    } catch (err) { setError(storageMessage(err)); toast('error',storageMessage(err)) }
  }
  return { history, dispatch, change, status, error, flush, saveNow, saveCopy }
}
