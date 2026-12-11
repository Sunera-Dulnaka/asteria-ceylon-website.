# Asteria Ceylon website

Plain HTML, CSS and JavaScript. No framework or build step.

- `index.html` — homepage
- `privacy.html` — privacy page
- `site.css` — all styles (palette and type at the top)
- `site.js` — header, scroll scenes, films, lightbox
- `assets/` — photos, films, logos and fonts (Noto-based Asteria Serif and Asteria Sans, SIL Open Font License)

Preview locally: `python3 -m http.server 8000`, then open http://localhost:8000/.

Deployed on Cloudflare (Workers Builds) from the `main` branch of this repository.
Other branches get preview deployments.
