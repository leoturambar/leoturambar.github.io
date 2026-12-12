# CLAUDE.md: Portfolio leoturambar.github.io

Technical reference for anyone working on this repository.
Editorial voice and content decisions live in `context.md` (gitignored, offline).

## The site

- Live at: leoturambar.github.io (GitHub Pages, publishes from `main`)
- Built in: plain HTML/CSS/JS, no framework, no build step
- Local repo path: Progetti/Claude Cowork/projects/portfolio/
- Shared stylesheet and scripts; each page is a standalone HTML file that links them
- Commit messages in English
- Publish with: git add . && git commit -m "message" && git push origin main
  (only after the owner has reviewed the change)

## Files

- index.html: home (hero simulation, through-line, figures, profile, projects, off the clock, contact)
- about.html: "Shedding light", essay with sidenotes
- experience.html: positions, results, publications, with left page index
- projects.html: four case studies (plates I–IV), with left page index
- skills.html: inventory with provenance, with left page index
- 404.html: uses root-absolute paths (/assets/...) because Pages serves it at any depth
- assets/css/site.css: the whole design system, in numbered sections
- assets/js/site.js: header state, mobile menu, reveal, page index, sidenotes (all pages)
- assets/js/cells.js: hero calcium-imaging simulation (index.html only)
- assets/figures/*.svg: project schematics, 800×500
- assets/portrait-800.webp: portrait for Profile (below 1024px) and the About header
- assets/portrait-hero.webp: transparent portrait in the home hero, 1024px and up;
  served through <picture> with a media query, so phones never download it.
  Above 1024px the Profile section hides its own copy and sets heading and text side by side
- assets/og-image.jpg: 1200×630 social preview
- assets/favicon.svg
- sitemap.xml, robots.txt: SEO

## Design system: "Two tracks"

The concept mirrors the portrait (half wireframe, half photograph): an
analytical track (mono labels, figures, numbers) and an emotional one
(serif display, essay prose). The narrative thread is light.

### Colour (CSS custom properties in :root)
- --ink #0b0a09 background; --ink-raised #13110f panels and figures
- --bone #ede6d9 text; --bone-2 / --bone-3 secondary and muted
- --rule / --rule-strong hairlines
- --gold #c9a96a accent: light, stimulus, emphasis (italic words in headings)
- --signal #9be7b4 cell response; used only in the hero simulation and its readout

### Type (Google Fonts)
- Display: Instrument Serif (headings, names, big numbers)
- Text: Newsreader with the opsz axis (body, essay, leads)
- Mono: IBM Plex Mono (labels, captions, metadata: the lab-notebook layer)
- Fluid sizes in :root: --fs-hero, --fs-page, --fs-d1..d3, --fs-lead, --fs-body, --fs-small, --fs-mono

### Recurring patterns
- .label: mono, uppercase, tracked; .label--gold for numbers
- Headings put one word in <em>, which renders italic gold
- Figure captions start with a bold mono tag: "Fig. 1", "Plate II"
- .reveal fades items in on scroll; stagger with style="--delay:.08s"
  (the only inline styles allowed)
- .page-head + .page-grid (left sticky .toc, content right) on inner pages
- .next link at the bottom of inner pages points to the next page in nav order
- Film grain: body::after with an SVG feTurbulence data URI

## Navigation

- Fixed header on every page; gains .is-scrolled after 24px
- Below 820px the nav becomes a full-screen overlay (html.menu-open),
  toggled by [data-menu-toggle]; closes on Escape, link click, or resize
- Active page: aria-current="page" on its nav link
- Contact link: href="#contact" on home, "index.html#contact" elsewhere
- Order: About · Experience · Projects · Skills · Contact, numbered 01–05

## Page index (TOC)

Uses getBoundingClientRect, NOT IntersectionObserver
(IntersectionObserver is used only for reveal animations and to pause the hero):
the last section whose top is above a 140px offset is active; its link gets
.is-active. Markup: <nav class="toc" data-toc> with links to section ids.
Hidden below 960px.

## Sidenotes (about.html)

- Markup: <span class="sn"><button class="sn__ref" type="button" aria-expanded="false"
  aria-controls="sn-N" aria-label="Note N">N</button><span class="sn__note" id="sn-N"
  data-n="N" role="note">…</span></span>
- Wider than 1100px: notes float in the right margin, buttons are inert
- 1100px and below: notes are hidden and the number toggles .is-open
- CSS and JS both key off (max-width: 1100px); keep them in sync

## Hero simulation (cells.js)

- Seeded culture (seed 2022), so the layout is identical on every visit
- Pauses when off-screen or the tab is hidden; static frame under prefers-reduced-motion
- Tuning lives inline: stimulation probability in step() (var p = …),
  neighbour propagation and refractory period in fire(), decay time constant in step()

## Rules for AI tools

- No dead code: remove CSS rules for elements that no longer exist
- No inline styles except --delay on .reveal items
- Mobile responsive by default: test at 375, 560, 900 and 1100px+ with no horizontal scroll
- Never overwrite files without showing the diff first, unless explicitly told to save directly
- Use placeholders for missing assets: note the expected filename and location
- All text content in English, following the voice rules in context.md
  (no em dashes, no filler vocabulary, sentence-case headers)
- Never publish private details: no phone number, no email unless the owner adds it,
  no client names, no salary information
- Clean, well-commented HTML/CSS
- One page or section at a time unless explicitly told otherwise
- If something sounds wrong or inconsistent with the established style, flag it
