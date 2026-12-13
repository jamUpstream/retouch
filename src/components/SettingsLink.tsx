import type { MouseEventHandler } from 'react'

export function SettingsLink({ onClick }: { onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  const query = new URLSearchParams({ from: location.pathname + location.search })
  return <a href={'/settings?' + query} className="settings-link" aria-label="Settings" title="Settings" onClick={onClick}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.5 4.4 10 2h4l.5 2.4 2.2 1.3L19 5l2 3.5-1.8 1.7v3.6l1.8 1.7-2 3.5-2.3-.7-2.2 1.3L14 22h-4l-.5-2.4-2.2-1.3L5 19l-2-3.5 1.8-1.7v-3.6L3 8.5 5 5l2.3.7z"/>
      <circle cx="12" cy="12" r="3.3"/>
    </svg><span>Settings</span>
  </a>
}
