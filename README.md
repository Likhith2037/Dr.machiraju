# Dr. Machiraju — Static Art Gallery

This is a static website. It has no hosted database, server account, checkout, or public content-management login.

## Technology

Eleventy is used as a lightweight static build tool. It copies the existing HTML, CSS, JavaScript, images and content files into `_site/`. The published folder contains ordinary static files and can be hosted by GitHub Pages, Netlify, Cloudflare Pages or most static hosts.

The existing `data.js` remains the artwork source for the gallery and artwork detail pages. The JSON files in `content/` hold website settings and structured profile/recognition information.

## Daily preview

Run:

```powershell
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:8080`. Local changes appear in the preview.

## Local Curator Studio

Run:

```powershell
npm.cmd run admin
```

Open `http://127.0.0.1:4177/`.

This interface is local-only and is never included in the public Eleventy output. It manages:

- artworks and collection assignments
- recognition records
- artist profile text
- site identity and contact details
- local image uploads
- dated project backups
- static `_site/` builds

Edits remain local until **Build website** is clicked and `_site/` is uploaded to the static host. Use the backup button before major changes.

## Build and publish

Run:

```powershell
npm.cmd run build
```

Upload the contents of `_site/` to the static host. Local changes become public only after building and uploading `_site/`. Never publish `_local/`, `node_modules/`, or `.env` files.
