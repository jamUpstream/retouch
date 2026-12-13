import {useEffect} from 'react'

function Privacy(){
  return <>
    <h2>Building a resume</h2>
    <p>Retouch lets you write, check and export a resume without signing in. Your browser stores guest resumes, folders, photos and drafts on this device. Import and export run in your browser. We read the text of an imported file locally and do not upload the original file.</p>
    <h2>Signing in and syncing</h2>
    <p>If you sign in with Google, we use your Google account identifier and name to create your Retouch profile. We store your profile, sign-in session records, folders and saved resumes, including any photos, in Cloudflare D1 so you can access them across devices.</p>
    <p>Signing in transfers the guest library in this browser, including Trash, to the selected account. Check the library first on shared devices. Signing out ends your session and leaves your account data in place.</p>
    <h2>Resume checks and AI</h2>
    <p>Basic checks run in your browser. When AI is available, scanning a resume also requests an AI review. Generating writing suggestions sends the selected text and any job description you include to our server and external AI services. Scans omit the personal information section and hidden lines, but other sections may still identify you. Review the outgoing text and remove sensitive details before submitting.</p>
    <p>External services process requests under their own policies. Retouch stores daily counts against a hashed account ID or guest IP address to enforce free usage limits. Counts reset at midnight UTC. We clear expired counts on subsequent requests.</p>
    <h2>Hosting and storage</h2>
    <p>Cloudflare hosts Retouch and processes connection information such as IP addresses to deliver and protect the site. Our <a href="/cookies">Cookie Policy</a> explains what we store in your browser.</p>
    <h2>Managing your information</h2>
    <p>Edit your details in the editor or your display name in Profile. To remove a resume, move it to Trash and choose Delete permanently. Trashed resumes remain available until you delete them permanently. Clearing browser data removes local drafts and preferences but leaves synced data in your account.</p>
  </>
}

function Cookies(){
  return <>
    <h2>Sign-in cookies</h2>
    <p>A cookie is a small value your browser sends back to a site. Retouch uses two cookies for Google sign-in. We don’t set advertising or analytics cookies.</p>
    <p><code>__Host-flow</code> connects your sign-in request to the response from Google. It lasts up to 10 minutes and is cleared when the sign-in flow finishes.</p>
    <p><code>__Host-session</code> keeps you signed in for up to 7 days. Signing out clears it. Google may use its own cookies on its sign-in pages.</p>
    <h2>Other browser storage</h2>
    <p><strong>IndexedDB</strong> holds your guest library, including resumes, photos, folders and Trash. Signing in moves that library to the selected account.</p>
    <p><strong>Local storage</strong> remembers your guest display name, appearance and editor preferences, and which version of the privacy notice you dismissed. These settings persist until changed or cleared.</p>
    <p><strong>Session storage</strong> keeps temporary information such as sign-in progress, setup drafts, resume scores and suggested edits in the current tab. Your browser normally clears it when you close the tab.</p>
    <h2>Your controls</h2>
    <p>You can block cookies or clear site data in your browser settings. Blocking cookies can prevent sign-in. Blocking browser storage can prevent saving drafts or remembering this notice.</p>
    <p><strong>Export guest resumes before clearing site data.</strong> Clearing it can permanently remove your local work. It won’t delete resumes already synced to your account.</p>
  </>
}

export default function PolicyPage(){
  const cookies=location.pathname.replace(/\/+$/,'')==='/cookies'
  const title=cookies?'Cookie Policy':'Privacy Policy'
  useEffect(()=>{document.title=title+' | Retouch'},[title])
  return <main className="policy-page">
    <nav aria-label="Site"><a className="brand" href="/">Retouch<span>.</span></a><a href="/">Back to home</a></nav>
    <h1>{title}</h1>
    <small>Last updated December 14, 2026</small>
    {cookies?<Cookies/>:<Privacy/>}
    <h2>Privacy questions</h2>
    <p>Visit the <a href="https://github.com/jamUpstream">Retouch maintainer’s GitHub profile</a> for contact options. For account requests, ask for a private way to get in touch. Never post a resume, email address or account details in a public issue.</p>
    <nav aria-label="Related pages">
      <a href={cookies?'/privacy':'/cookies'}>{cookies?'Privacy Policy':'Cookie Policy'}</a>
      <a href="/settings">Settings</a>
    </nav>
  </main>
}
