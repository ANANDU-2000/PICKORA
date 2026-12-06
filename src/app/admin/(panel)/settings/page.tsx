import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { getSettings } from '@/lib/queries'
import { saveSettings, saveNav, deleteNav } from '../../actions'

export const metadata = { title: 'Settings' }
export default async function Settings() {
  await requireUser('settings.manage')
  const [s, nav] = await Promise.all([getSettings(), db.navLink.findMany({ orderBy: [{ area: 'asc' }, { position: 'asc' }] })])
  const F = ({ k, label, type = 'text' }: { k: keyof typeof s; label: string; type?: string }) => <div><label className="label">{label}</label><input name={k} type={type} defaultValue={s[k]} className="input" /></div>
  return (
    <div className="max-w-3xl space-y-10">
      <h1 className="font-display text-3xl">Settings</h1>
      <form action={saveSettings} className="card grid gap-3 p-4 sm:grid-cols-2">
        <F k="brandName" label="Brand name" /><F k="tagline" label="Tagline" /><F k="announcement" label="Announcement bar (blank to hide)" /><F k="contactEmail" label="Contact email" type="email" />
        <F k="instagram" label="Instagram URL" /><F k="facebook" label="Facebook URL" /><F k="whatsapp" label="WhatsApp link (https://wa.me/…)" /><F k="seoDescription" label="Default meta description" />
        <div className="sm:col-span-2"><button className="btn btn-primary">Save settings</button></div></form>
      <section><h2 className="font-display text-xl">Navigation links</h2><p className="text-sm text-mute">If you add header or footer links they replace the defaults for that area.</p>
        <ul className="mt-3 space-y-2">{nav.map(n => <li key={n.id} className="card flex items-center justify-between p-3 text-sm"><span><span className="badge mr-2">{n.area}</span>{n.label} → {n.href}</span>
          <form action={deleteNav}><input type="hidden" name="id" value={n.id} /><button className="btn btn-sm btn-danger">Remove</button></form></li>)}</ul>
        <form action={saveNav} className="card mt-3 grid gap-3 p-4 sm:grid-cols-[120px_1fr_1fr_auto] sm:items-end">
          <div><label className="label">Area</label><select name="area" className="input"><option>header</option><option>footer</option></select></div>
          <div><label className="label">Label</label><input name="label" required className="input" /></div><div><label className="label">Link</label><input name="href" required placeholder="/category/…" className="input" /></div><button className="btn">Add</button></form></section>
    </div>
  )
}
