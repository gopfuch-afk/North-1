# North Star Public Adjusting — Homepage (v2)

Static site: HTML + CSS + JS. No build step, no framework.

```
index.html          page markup
styles.css          all styles (mobile layout below 1024px)
script.js           scroll scene (3 frames), step scrolling, counters, entrance animations,
                    mouse parallax, damage videos, menu, tabs, FAQ, form
state-globe.js      interactive map (loads d3 / topojson / map data from cdn.jsdelivr.net)
assets/             images, logos, damage-type icons
assets/video/       3 short black-and-white loops for the map (+ .jpg posters)
favicon.png, apple-touch-icon.png
vercel.json         caching + security headers
```

## Deploy to Vercel

**Option A — GitHub + Vercel (no terminal)**
1. Create a new repo on github.com (or open the v1 repo and replace its files).
2. "Add file → Upload files": drag in **the contents** of this folder
   (index.html, styles.css, script.js, state-globe.js, vercel.json, README.md,
   favicon.png, apple-touch-icon.png **and the whole `assets` folder** with `assets/video` inside).
   Do not upload the .zip itself.
3. Commit, wait until all files are uploaded (the videos take a few seconds).
4. vercel.com → **Add New → Project** → import the repo.
5. Framework Preset: **Other**. Root Directory: the folder that holds `index.html`.
   Build Command and Output Directory: leave empty.
6. **Deploy**.

If the v1 project is already connected to the repo, pushing the new files is enough:
Vercel redeploys by itself.

**Option B — Vercel CLI**
```bash
cd north-star-site
npx vercel          # first time: log in, accept the defaults
npx vercel --prod   # publish to production
```

## Caching
- `/assets/*` (images, icons, videos) are cached for a year. **If you replace a file in
  `assets/`, give it a new name** (e.g. `dmg-flood-2.mp4`) and update the reference,
  otherwise returning visitors keep the old one.
- `.css` / `.js` / HTML are always revalidated, so a new deploy shows up right away.

## Before going live
- **Claim form**: only shows a message on the page (script.js, "Claim form"). Connect it to
  your CRM / backend / a form service.
- **Case studies**: only Florida is real; Georgia, Tennessee, New Jersey, Delaware use sample
  figures (`cases` array in script.js, marked `sample: true`).
- **FAQ** answers 2–4 are placeholders.
- **Social preview**: set `og:image` in index.html to the full address once the domain is known,
  e.g. `https://your-domain.com/assets/northstar-logo.png`.

## Damage videos (hero map)
`assets/video/dmg-*.mp4`: 288×288 black-and-white loops (forward, then reversed), made from
free Pexels clips (Pexels license, free for commercial use, no attribution required):
- dmg-tornado-1 — pexels.com/video/4188273 (tornado aftermath, aerial, sped up ×3)
- dmg-tornado-2 — pexels.com/video/4196198 (tornado aftermath, aerial, sped up ×3)
- dmg-flood — Pexels clip 12504474 (car driving through a flooded road)
Each has a .jpg poster shown while it loads. They play only while the first block is on screen.
