# Pickora admin guide

## 1. Sign in

- Admin address: **https://pickora-zeta.vercel.app/admin** (it redirects to `/admin/login`)
- Use the email and password of your **owner account**. There is no default login. Each person creates the owner once, with a password only they know (see step 2).

## 2. Create your owner account (one time)

You need the production `DATABASE_URL` (Vercel → Project `pickora` → Settings → Environment Variables, or the Neon dashboard).

PowerShell, from the project folder:

```powershell
$env:DATABASE_URL = "<production DATABASE_URL>"
npm run create-owner -- you@example.com "Your Name" "a-long-unique-password"
```

- Password: at least 10 characters. Use a unique one.
- Running it again with the same email resets that owner's password.
- Do not commit the password or `DATABASE_URL`.

Add staff later in **Admin → Team** (Admin or Staff role, temporary password of 10+ characters). Role permissions are editable on the same page.

## 3. Add and publish a product

1. **Add product** → paste the affiliate URL → **Analyze product**.
   - If the page exposes public details, they fill in automatically.
   - Meesho and some other marketplaces block automated reads. You will see "Extraction failed" and get a blank draft with your link saved. Fill in the rest by hand. Nothing is faked.
   - **Skip analysis, enter manually** does the same without trying.
2. Review the draft:
   - Title, description (an AI suggestion appears below it when AI is configured, but is never published unless you copy it).
   - **Image URLs**, one per line. The first is the main image.
   - Specifications as `Key: Value` lines, category, tags.
   - Prices. Tick **"I checked these prices today"** only if you did. Discount badges appear only for verified prices.
3. Check the **Affiliate URL** is your own affiliate link.
4. **Save draft**, or **Approve & publish**. Use "Schedule" to publish later.
5. Open the live page from "View live page" and confirm the Buy button works.

Other product actions (Products list): publish/unpublish, feature, move up/down, duplicate, archive, delete.

## 4. Run the storefront

| Task | Where |
|---|---|
| Categories and images | Categories |
| Curated groups | Collections |
| Homepage sections, order, hide/show | Homepage |
| Brand, announcement bar, social links, nav links | Settings |
| Check or mark affiliate links expired | Affiliate links |

## 5. Promote and measure

- **Campaigns:** create one, then add `?c=<campaign-slug>` to any Pickora link.
- **Social & DMs → Share a product:** gets a share link, caption and hashtags to copy.
- **Analytics:** visitors, product views, outbound clicks, click-through rate, sources, devices; date filters; CSV export.
- **Important:** these are *outbound clicks*, not sales or commission. Real earnings come from your affiliate network's reports.

## 6. Instagram DM replies (optional)

Needs `META_VERIFY_TOKEN`, `META_APP_SECRET`, `META_PAGE_ACCESS_TOKEN` in Vercel and Meta app approval for Instagram messaging. Webhook URL: `https://pickora-zeta.vercel.app/api/meta/webhook`. Until then, rules can be saved but nothing is sent.

## 7. If something looks wrong

- Can't sign in: re-run `create-owner` for your email to reset the password. After 6 wrong attempts you are locked out for 15 minutes.
- Page shows "unavailable": the product's affiliate link is marked expired or broken. Fix it in Affiliate links.
- AI says "not configured" or errors: `GEMINI_API_KEY` is missing, invalid, or its Google project is suspended.
