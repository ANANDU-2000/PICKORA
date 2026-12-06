const P = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
export const SearchIcon = () => <svg {...P}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
export const MenuIcon = () => <svg {...P}><path d="M4 7h16M4 12h16M4 17h10" /></svg>
export const CloseIcon = () => <svg {...P}><path d="M6 6l12 12M18 6 6 18" /></svg>
export const ArrowUpRight = () => <svg {...P}><path d="M7 17 17 7M8 7h9v9" /></svg>
export const ShareIcon = () => <svg {...P}><path d="M12 4v11M7.5 8.5 12 4l4.5 4.5M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
export const LinkIcon = () => <svg {...P}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
export const WhatsAppIcon = () => <svg {...P}><path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 18.8L4 20z" /><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1.2-1.2-1.8-1-.8.6c-.8-.4-1.5-1.1-1.9-1.9l.6-.8-1-1.8L9 9.5z" /></svg>
export const InstagramIcon = () => <svg {...P}><rect x="4" y="4" width="16" height="16" rx="4.5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.8" cy="7.2" r=".6" fill="currentColor" /></svg>
export const FacebookIcon = () => <svg {...P}><path d="M14 8h2.5V4.5H14a3.5 3.5 0 0 0-3.5 3.5v2H8v3.5h2.5V20H14v-6.5h2.5L17 10h-3V8.5c0-.3.2-.5.5-.5z" /></svg>
export const ChevronDown = () => <svg {...P} width={16} height={16}><path d="m6 9 6 6 6-6" /></svg>
export const Logo = () => (
  <span className="inline-flex items-center gap-2 font-display text-[1.45rem] font-semibold tracking-tight">
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden><rect width="26" height="26" fill="#111" /><path d="M8 20V6h6a4.5 4.5 0 0 1 0 9H8" stroke="#d6ff3d" strokeWidth="2.4" fill="none" strokeLinecap="square" /></svg>
    Pickora
  </span>
)
