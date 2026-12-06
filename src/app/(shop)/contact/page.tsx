import { getSettings } from '@/lib/queries'
export const metadata = { title: 'Contact' }
export default async function Page() {
  const s = await getSettings()
  return (<article className="mx-auto max-w-2xl px-4 py-14 sm:px-6"><h1 className="font-display text-4xl">Contact</h1>
    <div className="mt-6 space-y-3">{s.contactEmail ? <p>Email us at <a className="underline" href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a>.</p> : <p>Reach us on our social channels below.</p>}
      {s.instagram && <p><a className="underline" href={s.instagram}>Instagram</a></p>}{s.whatsapp && <p><a className="underline" href={s.whatsapp}>WhatsApp</a></p>}</div></article>)
}
