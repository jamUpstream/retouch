import './skeleton.css'

export function Skeleton() {
  const path = location.pathname
  const editor = path.startsWith('/editor/')
  const library = path.startsWith('/resumes')
  const label = editor ? 'Opening your resume' : library ? 'Loading your resumes' : 'Loading Retouch'
  return <div role="status" aria-busy="true" aria-label={label} className={'skeleton '+(editor?'sk-editor':library?'sk-library':'sk-page')}>
    <div className="sk-top"><i/><i/></div>
    <div className="sk-body" aria-hidden="true">
      <div className="sk-lines"><i/><i/><i/><i/><i/></div>
      {editor && <div className="sk-canvas"><div className="sk-lines"><i/><i/><i/><i/><i/></div></div>}
      {library && <div className="sk-cards"><i/><i/><i/></div>}
    </div>
  </div>
}
