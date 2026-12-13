import { useEffect, useState } from 'react'
import { ReorderDemo } from './ReorderDemo'
import { templates } from '../../domain/templates'
import { TemplateCarousel } from './TemplateCarousel'
import './landing.css'

function SectionLinks() {
  return <>
    <a href="#organize">Features</a>
    <a href="#ai">AI help</a>
    <a href="#files">Import and export</a>
    <a href="#templates">Templates</a>
  </>
}

function Header() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setScrolled(!entry.isIntersecting)
    })
    observer.observe(document.getElementById('top')!)
    return () => observer.disconnect()
  }, [])
  const links = <>
    <a href="#templates">Templates</a>
    <a className="signin" href="/start?intent=signin">Sign in</a>
    {buildLink}
  </>
  return (
    <header className={scrolled ? 'scrolled' : undefined}>
      <a className="brand" href="#top">Retouch<span>.</span></a>

        <nav className="desktop-nav" aria-label="Explore">{links}</nav>
        <button className="menu-toggle" aria-label="Menu" popoverTarget="mobile-nav">
          <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M3 5h16"/><path d="M3 11h16"/><path d="M3 17h16"/>
          </svg>
        </button>
        <nav popover="auto" id="mobile-nav" aria-label="Explore"
          onClick={event => event.currentTarget.hidePopover()}
          onBlur={event => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)
              && !event.relatedTarget.closest('.menu-toggle')) event.currentTarget.hidePopover()
          }}>{links}</nav>

    </header>
  )
}

function BackToTop() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setVisible(!entry.isIntersecting)
    }, { rootMargin: '320px 0px 0px' })
    observer.observe(document.getElementById('top')!)
    return () => observer.disconnect()
  }, [])
  return <a className="back-top" href="#top" aria-label="Back to top" title="Back to top" hidden={!visible}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20V4m-7 7 7-7 7 7"/>
    </svg>
  </a>
}

function Footer() {
  return <footer>
    <div className="footer-intro">
      <a className="brand" href="#top">Retouch<span>.</span></a>
      <p>Your experience, retouched.</p>
    </div>
    <nav aria-label="Explore Retouch">
      <h3>Explore</h3>
      <SectionLinks/>
      <a href="/settings?from=/">Settings</a>
    </nav>
    <nav aria-label="Resume templates">
      <h3>Templates</h3>
      {templates.map(name => <a key={name} href={'/start?template=' + name}>{name}</a>)}
    </nav>
    <small>© {new Date().getFullYear()} Retouch</small>
  </footer>
}

function ExperienceDemo() {
  const [revised, setRevised] = useState(false)
  return (
    <div className="panel sample">
      <div className="paper">
        <label className="demo-name">
          <input aria-label="Name" defaultValue="Mara Santos" placeholder="Full name" />
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/>
          </svg>
        </label>
        <input aria-label="Job title" defaultValue="Marketing Associate" placeholder="Job title" />
        <hr />
        <small>Experience</small>
        <div aria-live="polite" className={revised ? 'bullet revised' : 'bullet'}>
          {revised ? 'Produced weekly posts and reports.'
                   : 'I wrote posts and reports every week.'}
        </div>
        <button onClick={() => setRevised(!revised)}>{revised ? 'Undo' : 'Retouch this line'}</button>
      </div>
    </div>
  )
}

function Features({ id, title, items }: { id?: string, title: string, items: [string, string][] }) {
  return <section id={id} className="features">
    <h2>{title}</h2>
    <div>{items.map(([name, description]) =>
      <div key={name}><h3>{name}</h3><p>{description}</p></div>
    )}</div>
      {id==='ai' && <p className="ai-limits"><strong>Free AI requests</strong> · 3 per guest network or 10 per signed-in account each day.
        {' '}Everyone shares a daily total of 50. Once it runs out, AI pauses until midnight UTC. You can still edit and export.</p>}
  </section>
}

const buildLink = <a className="primary" href="/start">Build my resume</a>

function Landing() {
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer.unobserve(entry.target)
        entry.target.classList.remove('pending-reveal')
        if (entry.boundingClientRect.top > 0) entry.target.classList.add('entered')
      }
    })
    const targets = 'main h2, #organize p, .features > div > div, #files p, .gallery, .closing a, footer > *'
    document.querySelectorAll(targets).forEach(item => {
      item.classList.add('pending-reveal')
      observer.observe(item)
    })
    return () => observer.disconnect()
  }, [])
  return <main>
    <section className="hero">
      <div className="pitch">
        <h1>Your experience, <em>retouched.</em></h1>
        <p>Turn your experience into a clear, polished resume with AI.</p>
        {buildLink}
        <p>No account needed.</p>
      </div>
      <ExperienceDemo />
    </section>
    <ReorderDemo />
    <Features title="One home for every version" items={[
      ['My resumes', 'Keep a copy for each job, search them and sort them into folders.'],
      ['Guided start', 'Answer a few short questions, one screen at a time.'],
      ['Account optional', 'Start as a guest. Add Google sign-in when you want to sync.']
    ]} />
    <Features id="ai" title="Help that asks, not invents" items={[
      ['Talk it out', 'Describe a job casually and get clear bullet points back.'],
      ['Match the job post', 'Paste a description and see which keywords are missing.'],
      ['You decide', 'Every change is a suggestion you accept, edit or reject.']
    ]} />
    <section id="files">
      <h2>Bring the old one. Take the new one.</h2>
      <p>Import a PDF, DOCX or TXT and review what we read before anything is saved. Export to the same three formats, with selectable text that applicant tracking systems can read.</p>
    </section>
    <TemplateCarousel/>
    <section className="closing">
      <h2>Start with one sentence about your last job.</h2>
      {buildLink}
    </section>
  </main>
}

export default function LandingPage() {
  return <>
    <span id="top" aria-hidden="true" />
    <Header/>
    <Landing/>
    <Footer/>
    <BackToTop/>
  </>
}
