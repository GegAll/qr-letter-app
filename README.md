# Sealed — QR Gift & Invitation Letters

A mobile-first web app for creating personalized digital letters (with formatted text, images, and YouTube embeds) behind an animated envelope screen and a printable QR code.

## Features (Phases 1–4 Complete)
- **Envelope & Letter Viewer:** Interactive layered CSS envelope with 3D flap-opening animation, wax seal, `To:` / `From:` card, cover message, and stationery letter view
- **Create Letter Editor:** Headings, styled paragraphs (size, color, bold, italic, alignment), images (URL or client-side resized local upload), validated YouTube embeds, and dividers — with block reordering and `localStorage` draft auto-save
- **Printable QR Export:** High-error-correction (`H`) QR codes via `qrcode` with **Download SVG**, **Download PNG (1024px)**, and **Print Card** (`@media print` layout)
- **Cloud Persistence (Supabase):**
  - **Save & Publish** uploads local images to the `letter-images` bucket and creates a short shareable link (`/#/l/<slug>`) + secret edit link (`/#/edit/<token>`)
  - Strict RLS via Postgres RPC functions (`create_letter`, `get_letter_by_slug`, `get_letter_by_token`, `update_letter_by_token`) so `edit_token` is never exposed publicly
  - Optional `VITE_PUBLIC_SITE_URL` override to lock QR codes to your custom domain

## Run Locally
Requires [Node.js LTS](https://nodejs.org/).

```bash
npm install
npm run dev
```

*(On Windows PowerShell, use `npm.cmd run dev` if script execution is restricted.)*

## Supabase Setup
1. Create a free project at [supabase.com](https://supabase.com/).
2. Open **SQL Editor → New query**, paste [supabase/schema.sql](supabase/schema.sql), and click **Run**.
3. Copy `.env.example` to `.env.local` and fill in your values from **Project Settings → API**:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
4. Restart `npm run dev`.

## Deploy (Phase 4)

### Option A: Vercel (Recommended)
1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new) (Vercel auto-detects `vercel.json` + Vite).
3. Add Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - *(Optional)* `VITE_PUBLIC_SITE_URL` — e.g. `https://letters.yourdomain.com`
4. Click **Deploy**, then attach your custom domain under **Settings → Domains**.

### Option B: Cloudflare Pages
1. Push this repo to GitHub.
2. Create a Pages project in Cloudflare Dashboard:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables.
4. Security headers in [public/_headers](public/_headers) are applied automatically.

## Print-Scan Test Checklist (Before Printing Real Gifts)
1. **Use a permanent HTTPS custom domain** (~€10/year) — never print `http://localhost` or a temporary preview URL.
2. **Download SVG** (preferred for sharp print edges) or **PNG (1024px)**.
3. **Keep the white border (quiet zone)** around the QR code — don't crop into the modules.
4. **Print size:** aim for at least **2.5 × 2.5 cm (1 × 1 in)** on matte cardstock (glossy paper can glare under indoor lights).
5. **Real-world scan test:** print one test card, fold/curve it slightly, and scan with **both iOS Camera and Android Camera** from ~15–25 cm away.
6. **Save the Private Edit Link** (`/#/edit/<token>`) so you can fix typos or swap photos later without reprinting the QR code.
7. **Watch Supabase free-tier pausing:** free projects pause after 7 days of inactivity — open a live link once in a while or upgrade before sending important event invitations (like weddings).
