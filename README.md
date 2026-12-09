# North Star Public Adjusting — Homepage

Static site (HTML + CSS + JS). No build step needed.

```
index.html          page markup
styles.css          all styles (mobile layout below 1024px)
script.js           menu, hero scaling, tabs, FAQ, carousel, form
assets/             images from Figma
favicon.png, apple-touch-icon.png
vercel.json         caching + security headers
```

## Deploy to Vercel

**Option A — no terminal**
1. Push this folder to a GitHub repo (or upload it on github.com → "Add file → Upload files").
2. On vercel.com → **Add New → Project** → import the repo.
3. Framework Preset: **Other**. Leave Build Command and Output Directory empty.
4. Click **Deploy**.

**Option B — Vercel CLI**
```bash
cd north-star-site
npx vercel          # first time: log in and answer the prompts (defaults are fine)
npx vercel --prod   # publish to production
```

## Before going live
- The claim form only shows a thank-you message (see `script.js`, "Claim form"). Connect it to your backend, CRM or a form service.
- FAQ answers 2–4 and damage items outside "Weather" are placeholders.
- Add more case studies in the `cases` array in `script.js`.
