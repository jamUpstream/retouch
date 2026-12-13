import { useEffect, useState } from 'react'
import { ReorderDemo } from './ReorderDemo'
import { TemplateCarousel } from './TemplateCarousel'
import './landing.css'
import {PolicyLinks} from '../../components/PrivacyNotice'

function SectionLinks() {
  return <>
    <a href="#organize">Features</a>
    <a href="#ai">AI help</a>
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
      <SectionLinks/>
      <a href="/settings?from=/">Settings</a>
      <PolicyLinks/>
    </nav>
    <small>© {new Date().getFullYear()} Retouch</small>
  </footer>
}

function ExperienceDemo() {
  const [stage,setStage]=useState<'idle'|'review'|'accepted'>('idle')
  const original='I wrote posts and reports every week.'
  const suggestion='Wrote posts and prepared reports on a weekly schedule.'
  return <div className="paper">
    <input aria-label="Name" defaultValue="Mara Santos" placeholder="Full name"/>
    <textarea aria-label="Job title" rows={1} defaultValue="Marketing Associate · Manila, Philippines" placeholder="Job title"/>
    <hr/>
    <small>Experience</small>
    <div><strong>Marketing Associate, Kapehan Co.</strong> <span className="example-dates">2023 – Present</span></div>
    <div className="example-line">Planned campaigns for six café openings across Metro Manila.</div>
    <div aria-live="polite" className={'bullet '+stage}>
      {stage==='review' && <s>{original}</s>}
      <div className="example-line">{stage==='idle'?original:suggestion}</div>
      {stage==='review'?<>
        <div>How many posts did you write each week, and who read the reports?</div>
        <div className="actions">
          <button className="primary" onClick={()=>setStage('accepted')}>Accept</button>
          <button onClick={()=>setStage('idle')}>Reject</button>
        </div>
      </>:stage==='idle'?<button onClick={()=>setStage('review')}>Retouch this line</button>:
        <button onClick={()=>setStage('idle')}>Undo</button>}
    </div>
  </div>
}

function Features(){
  return <section id="organize" className="features">
    <h2>Everything between a rough note and a sent application</h2>
    <div className="examples">
      <ReorderDemo/>
      <div className="example-card">
        <h3>Match the job post</h3>
        <p>Paste a description and see which keywords are missing.</p>
        <div className="keywords">
          <span>✓ copywriting</span><span>✓ email marketing</span>
          <span>+ SEO · missing</span><span>+ budgeting · missing</span>
        </div>
      </div>
      <div className="example-card">
        <h3>Talk it out</h3>
        <p>Describe a job casually and get clear bullet points back.</p>
        <div className="quote">“I answered customer emails and fixed order mixups.”</div>
        <div className="answer">• Answered customer emails<br/>• Resolved order errors</div>
      </div>
    </div>
    <div className="trio">
      <div><h3>My resumes</h3><p>Keep a copy for each job, search them and sort them into folders.</p></div>
      <div><h3>Guided start</h3><p>Answer a few short questions, one screen at a time.</p></div>
      <div><h3>Account optional</h3><p>Start as a guest. Sign in with Google to sync across devices.</p></div>
    </div>
  </section>
}

function AiHelp(){
  return <section id="ai" className="features">
    <h2>Help that asks, <em>not invents.</em></h2>
    <div className="trio">
      <div><h3>You say it</h3><p>Start with plain words about what you did.</p></div>
      <div><h3>It asks</h3><p>Missing a number or a detail? Retouch can ask you to fill in the gaps.</p></div>
      <div><h3>You decide</h3><p>Review each suggestion and accept, edit or reject it.</p></div>
    </div>
    <aside className="ai-limits">
      <span><b>3</b>a day per guest network</span>
      <span><b>10</b>a day signed in</span>
      <p><strong>Free writing requests.</strong> AI scans allow 1 per guest network or 5 per account daily. Both share 50 requests sitewide and reset at midnight UTC. Editing, exports and basic checks stay available.</p>
    </aside>
    <article className="analyze-link">
      <div><h3>How does your resume read?</h3><p>Check your score, find missing keywords and see what to edit. Basic checks are free and unlimited.</p></div>
      <a className="primary" href="/analyze">Check my resume</a>
    </article>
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
    const targets = 'main h2, .examples > div, .trio > div, .ai-limits, .analyze-link, #files p, .gallery, .closing a, footer > *'
    document.querySelectorAll(targets).forEach(item => {
      item.classList.add('pending-reveal')
      observer.observe(item)
    })
    return () => observer.disconnect()
  }, [])
  return <main>
    <section className="hero">
      <div className="pitch">
        <h1><span>Your experience,</span> <em>retouched.</em></h1>
        <p>Turn rough notes into a resume. Edit right on the page and choose which AI suggestions to keep.</p>
        <div className="actions">{buildLink}<a href="/resumes?import=1">Import resume</a></div>
        <p>No account needed. Export PDF, DOCX or TXT.</p>
      </div>
      <ExperienceDemo/>
    </section>
    <Features/>
    <AiHelp/>
    <section id="files">
      <h2>Bring the old one.<br/>Take the new one.</h2>
      <div>
        <div className="formats"><span>PDF</span><span>DOCX</span><span>TXT</span></div>
        <p>Import a file and review what we read before anything is saved. Export to the same three formats, with selectable text that applicant tracking systems can read.</p>
      </div>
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
