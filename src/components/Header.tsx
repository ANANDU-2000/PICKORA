'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Logo, MenuIcon, CloseIcon } from './icons'
import { SearchBox } from './SearchBox'

export function Header({ links }: { links: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <button className="-ml-2 grid h-11 w-11 place-items-center lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <CloseIcon /> : <MenuIcon />}</button>
        <Link href="/" aria-label="Pickora home" className="shrink-0"><Logo /></Link>
        <nav className="ml-4 hidden gap-5 text-sm font-medium lg:flex" aria-label="Main">
          {links.map(l => <Link key={l.href + l.label} href={l.href} className="whitespace-nowrap hover:underline underline-offset-4">{l.label}</Link>)}
        </nav>
        <div className="ml-auto hidden w-full max-w-xs lg:block"><SearchBox /></div>
      </div>
      {open && (
        <div className="border-t border-line bg-paper px-4 pb-6 pt-4 lg:hidden">
          <SearchBox onDone={() => setOpen(false)} />
          <nav className="mt-4 grid" aria-label="Mobile">
            {links.map(l => <Link key={l.href + l.label} href={l.href} onClick={() => setOpen(false)} className="border-b border-line py-3 text-lg font-display">{l.label}</Link>)}
          </nav>
        </div>
      )}
    </header>
  )
}
