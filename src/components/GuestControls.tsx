import { toast } from './Toast'
import { logout,session } from '../storage/account'
import { guestLibrary,storageMessage } from '../storage/guest'

export function GoogleOption({before}:{before?:()=>void}) {
  if(session.user) return <button type="button" onClick={()=>logout().catch(e=>toast('error',storageMessage(e)))}>Sign out</button>
  return <div className="google-option">
    <button type="button" onClick={async()=>{
      if(!session.google) return toast('info','Google sign-in is unavailable here. You can continue on this device.')
      try {
        await guestLibrary()
        const setup=before && new URLSearchParams(location.search).get('intent')!=='signin'
        if(setup) before()
        sessionStorage.setItem('retouch.signin','pending')
        location.assign('/api/auth/google?from='+(setup?'start':'resumes'))
      } catch {toast('error','Allow browser storage to continue with Google.')}
    }}>Continue with Google</button>
  </div>
}
