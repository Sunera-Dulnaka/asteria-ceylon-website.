# Asteria Ceylon

Static website exported from the published version of https://asteriaceylon.com/.
Source revision: `6e889d0d12117997692f9bdced10d8ad706a998a` (published site version 20).

## Edit and preview

This site uses plain HTML, CSS, and vanilla JavaScript. There is no framework,
package installation, build step, or application server. Edit `index.html`
for the homepage and `privacy.html` for the privacy page. Images, video clips,
and fonts are under `assets/`. From the extracted folder, run
`python3 -m http.server 8000` and open http://localhost:8000/.

## Cloudflare Pages

Extract the ZIP into your GitHub repository so `index.html` is at its root.
Import the repository in Cloudflare Pages and use these settings:

| Setting | Value |
| --- | --- |
| Production branch | `main` (or your repository's production branch) |
| Framework preset | None |
| Root directory | Repository root |
| Build command | `exit 0` (no build is needed) |
| Build output directory | `.` (repository root) |

No `_headers`, `_redirects`, Wrangler config, or environment variables are
required by this release. The previous host's configuration is not needed for
Cloudflare Pages. The HTML and assets keep their published paths. This export
adds only this README and `favicon.svg`, a standalone copy of the favicon
embedded in the homepage. The live host injects an edge script into HTML
responses. It is not part of the editable site source.

[Cloudflare Pages static HTML guide](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)
