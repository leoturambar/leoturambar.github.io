# leoturambar.github.io

Personal site of Leonardo Maver: physicist, former bioelectronics researcher, now an application specialist in life-sciences microscopy.

Live at <https://leoturambar.github.io/>.

## What's here

| Page | Contents |
| --- | --- |
| `index.html` | Home: the through-line, key results, profile, projects, contact |
| `about.html` | *Shedding light*, a short autobiography with sidenotes |
| `experience.html` | Positions, results and publications |
| `projects.html` | Four tools, written up as case studies |
| `skills.html` | An inventory of skills, with provenance |
| `404.html` | A negative result |

The hero on the home page is a small simulation: stem cells on a light-sensitive polymer, answering a moving spot of light with calcium transients. It lives in `assets/js/cells.js` and pauses when off-screen or when the visitor prefers reduced motion.

## Building and previewing

There is no build step. The site is plain HTML, one shared stylesheet and two small scripts:

```
assets/css/site.css    design tokens, layout and every component
assets/js/site.js      header, mobile menu, reveal-on-scroll, page index, sidenotes
assets/js/cells.js     the hero simulation (home page only)
assets/figures/        project schematics (SVG)
```

To preview locally, serve the folder with any static server, for example:

```
python -m http.server 8000
```

then open <http://localhost:8000>. Pushing to `main` publishes the site through GitHub Pages.

## Credits

Typefaces: Instrument Serif, Newsreader and IBM Plex Mono, served by Google Fonts. Everything else is handmade.
