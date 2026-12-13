import { openDB,type IDBPObjectStore } from 'idb'
import { emptyLibrary, librarySchema, updateLibrary, type Action, type Library } from '../domain/library'

// Read and modify in one transaction so separate tabs cannot overwrite unrelated changes.
export async function localTransaction<T>(work:(store:IDBPObjectStore<unknown,ArrayLike<string>,'guest','readwrite'>)=>Promise<T>) {
  const db = await openDB('retouch', 1, {
    upgrade(db) { db.createObjectStore('guest') }
  })
  try {
    const tx = db.transaction('guest', 'readwrite')
    const result=await work(tx.store)
    await tx.done
    return result
  } finally {
    db.close()
  }
}

export async function guestLibrary(action?: Action): Promise<Library> {
  return localTransaction(async store=>{
    const stored = await store.get('library')
    const current = stored === undefined ? emptyLibrary() : librarySchema.parse(stored)
    const next = action ? updateLibrary(current, action) : current
    if (action || stored === undefined) await store.put(next, 'library')
    return next
  })
}

export function storageMessage(error: unknown) {
  if (error instanceof Error && error.name === 'Error') return error.message
  return 'Could not access your library. Check browser storage and available space, then try again.'
}
