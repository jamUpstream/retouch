import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { Component, type ReactNode } from 'react'
import './styles/tokens.css'
import './styles/base.css'
import { Skeleton } from './components/Skeleton'
import { ToastHost } from './components/Toast'
import { ConfirmProvider } from './components/ConfirmAction'
import { AccountGate } from './components/AccountGate'
import { PrivacyNotice } from './components/PrivacyNotice'

const path = location.pathname.replace(/\/+$/, '')
const policy = path === '/privacy' || path === '/cookies'
const Page = policy ? lazy(() => import('./components/PolicyPage'))
  : path === '/start' ? lazy(() => import('./features/onboarding/Onboarding'))
  : path === '/analyze' ? lazy(() => import('./features/analyzer/Analyzer'))
  : path === '/settings' ? lazy(() => import('./features/settings/Settings'))
  : path.startsWith('/editor/') ? lazy(() => import('./features/editor/Editor'))
  : path === '/resumes' ? lazy(() => import('./features/library/Library'))
  : lazy(() => import('./features/landing/Landing'))

class PageBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }

  render() {
    if (!this.state.failed) return this.props.children
    return <main role="alert" className="page-error">
      <h1>This page couldn’t load</h1>
      <p>Reload to try again. You don’t need to clear your browser data.</p>
      <button className="primary" onClick={() => location.reload()}>Reload page</button>
    </main>
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PageBoundary>
      <ToastHost/>
      {!policy && <PrivacyNotice/>}
      <ConfirmProvider><Suspense fallback={<Skeleton/>}>
        {path==='/start'||path==='/resumes'||path==='/analyze'||path.startsWith('/editor/')?<AccountGate><Page/></AccountGate>:<Page/>}
      </Suspense></ConfirmProvider>
    </PageBoundary>
  </StrictMode>
)
