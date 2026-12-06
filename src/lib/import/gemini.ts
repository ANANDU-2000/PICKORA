export type AiResult = { ok: true; description: string; tags: string[]; category?: string } | { ok: false; reason: string }

export const aiConfigured = () => !!process.env.GEMINI_API_KEY

export async function enhanceWithGemini(input: { title: string; description?: string; specs?: Record<string, string>; categories: string[]; marketplace: string }): Promise<AiResult> {
  const key = process.env.GEMINI_API_KEY
  if (!key) return { ok: false, reason: 'AI is not configured (GEMINI_API_KEY missing).' }
  const prompt = `You write copy for a curated shopping discovery site. Using ONLY the facts below, write:
- "description": 2-3 short, honest, SEO-friendly paragraphs (max 120 words total). Do not invent specifications, prices, ratings, materials or claims that are not in the facts.
- "tags": 5-8 lowercase search tags.
- "category": the best match from this list, or "" if none fits: ${JSON.stringify(input.categories)}.
Facts: title=${JSON.stringify(input.title)}; marketplace=${input.marketplace}; description=${JSON.stringify(input.description ?? '')}; specs=${JSON.stringify(input.specs ?? {})}.`
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST', signal: AbortSignal.timeout(20000),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { description: { type: 'STRING' }, tags: { type: 'ARRAY', items: { type: 'STRING' } }, category: { type: 'STRING' } }, required: ['description', 'tags'] } },
      }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return { ok: false, reason: `Gemini request failed (${res.status}): ${body?.error?.message ?? res.statusText}` }
    }
    const data = await res.json()
    const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}')
    if (!parsed.description) return { ok: false, reason: 'Gemini returned no description.' }
    return { ok: true, description: String(parsed.description), tags: (parsed.tags ?? []).map(String).slice(0, 8), category: parsed.category || undefined }
  } catch (e) {
    return { ok: false, reason: `Gemini error: ${(e as Error).message}` }
  }
}

export function generateCaption(input: { title: string; price?: string | null; url: string }) {
  const caption = `Found this and loved it: ${input.title}${input.price ? ` (${input.price})` : ''}
Shop it here: ${input.url}

Affiliate link: we may earn a commission at no extra cost to you.`
  const words = input.title.toLowerCase().split(/\W+/).filter(w => w.length > 3).slice(0, 4)
  const hashtags = [...new Set(['pickora', 'shoppingfinds', 'trending', 'musthave', 'onlineshopping', ...words])].map(t => '#' + t)
  return { caption, hashtags }
}
