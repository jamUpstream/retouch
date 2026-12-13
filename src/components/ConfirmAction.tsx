import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

type Prompt={title:string;description:string;action:string;onConfirm:()=>void}
export type Confirm=(prompt:Prompt)=>void
const Context=createContext<Confirm|null>(null)

export function useConfirm() {
  const confirm=useContext(Context)
  if(!confirm) throw new Error('Missing confirmation provider')
  return confirm
}

// Keep the dialog outside popovers and drag handles, including during import review.
export function ConfirmProvider({children}:{children:ReactNode}) {
  const [prompt,ask]=useState<Prompt>()
  const dialog=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{
    if(prompt) dialog.current?.showModal()
  },[prompt])
  function close(){
    dialog.current?.close()
    ask(undefined)
  }
  return <Context.Provider value={ask}>
    {children}
    {prompt && <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirm-title"
      aria-describedby="confirm-description" onCancel={close} onKeyDown={e=>e.stopPropagation()}>
      <h2 id="confirm-title">{prompt.title}</h2>
      <p id="confirm-description">{prompt.description}</p>
      <div>
        <button type="button" onClick={close}>Cancel</button>
        <button type="button" className="primary" onClick={()=>{close();prompt.onConfirm()}}>{prompt.action}</button>
      </div>
    </dialog>}
  </Context.Provider>
}
