import { requireUser } from '@/lib/auth'
import { analyzeProduct } from '../../actions'
import { ActionForm, Submit } from '@/components/AdminUI'
import { aiConfigured } from '@/lib/import/gemini'

export const metadata = { title: 'Add product' }
export default async function ImportPage() {
  await requireUser('import.analyze')
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-3xl">Add a product</h1>
      <p className="mt-2 text-mute">Paste your affiliate link. Pickora reads the product’s public page details, drafts a description, and lets you review everything before publishing.</p>
      <ActionForm action={analyzeProduct} className="card mt-6 space-y-4 p-5">
        <div><label className="label" htmlFor="url">Affiliate product URL</label><input id="url" name="url" type="url" required placeholder="https://www.meesho.com/…" className="input" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allowDuplicate" value="1" /> Allow even if this URL is already in the catalogue</label>
        <div className="flex flex-wrap gap-2"><Submit>Analyze product</Submit><Submit className="btn" name="manual" value="1">Skip analysis, enter manually</Submit></div>
      </ActionForm>
      <ul className="mt-6 list-disc space-y-1 pl-5 text-sm text-mute">
        <li>Only publicly available page details are read. If a marketplace blocks automated access, you’ll be told and can fill the form in by hand.</li>
        <li>Your affiliate URL is stored exactly as pasted.</li>
        <li>AI descriptions: <b>{aiConfigured() ? 'enabled' : 'not configured — write the description manually'}</b>.</li>
      </ul>
    </div>
  )
}
