import type { MouseEventHandler } from 'react'

export function BackLink({href,children,onClick}:{
  href:string; children:string; onClick?:MouseEventHandler<HTMLAnchorElement>
}) {
  return <a className="back-link" href={href} onClick={onClick}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 12H4m7-7-7 7 7 7"/>
    </svg>
    {children}
  </a>
}
