# Site structure

- Root `*.html`: public page source. Keep these at root: `tools/catalogue-engine.cjs` updates them and links use these URLs.
- `assets/css/`: public style sheets moved from root.
- `assets/js/`: public browser scripts moved from root.
- `assets/img/`: site images stay in their original location on your PC; the source review ZIP omitted them.
- Root `data.js`, `canonical-live.js`, `gallery-tiles.js`, `cms-loader.js`, `work.js`, `endaro-folder-gallery.js`: kept at root because `tools/catalogue-engine.cjs` generates or patches them there.
- `content/`: source JSON for the editor and Eleventy build.
- `_local/`: local admin frontend, including Firebase sign-in.
- `tools/`: local admin backend and catalogue/build tools.
- `docs/archive/`: historical backup HTML, no longer published.
- `_site/`: generated output; never edit directly.

## Apply to your complete local site

Use the included `apply-organization.ps1` from your existing site folder. It moves only the files listed in `organization-manifest.json`, updates the public HTML references, and verifies them. It keeps your large images in place. Back up or commit your work first.

After applying, run `npm run build` and `npm run admin` from the existing site directory. Use your normal `git add -A`, commit and push after reviewing the build and browser pages. The `ADMIN_UIDS` setting still applies to the local admin server.
