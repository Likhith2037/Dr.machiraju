# Beginner Maintenance Guide

## Folder guide

- `data.js` — collection and artwork catalog used by Gallery, Artworks and artwork detail pages.
- `content/site.json` — artist name, email, phone, WhatsApp and social links.
- `content/artist.json` — brief profile notes. Keep these factual.
- `content/recognition.json` — structured recognition records. Only add verified items.
- `assets/img/` — current site images.
- `_local/admin.html` — local-only catalog editor from earlier work. It is excluded from Git and Eleventy builds.
- `_site/` — generated publication folder. Rebuild after content changes.

## Add a painting

1. Prepare a high-quality JPEG or PNG copy that preserves the complete painting.
2. Put it in `assets/img/` inside the matching collection folder.
3. Open `data.js` and find the collection in `WORKS`.
4. Add or edit an artwork object:

```js
{
  title: "Painting title",
  full: "assets/img/collection/painting.jpg",
  thumb: "assets/img/collection/painting.jpg",
  explicitId: "unique-painting-id",
  medium: "Oil on canvas",
  dimensions: "24 × 30 in",
  year: "2026"
}
```

5. Leave unknown fields blank or marked “To be confirmed.”
6. Run `npm.cmd run dev` and open the Gallery and artwork detail page.

## Change text

- Homepage text: `home.html`
- Artist biography: `about.html`
- Contact details: `contact.html` and `content/site.json`
- Recognition: `recognition.html` and `recognition-article.html`

Do not invent dates, awards, names or dimensions.

## Recognition records

For each public record, keep:

- title
- year
- presenter or publication
- exhibition or event
- web image path
- original/source link
- verification status
- publication permission status

Do not publish a full newspaper scan unless permission is confirmed.

## Preview

```powershell
npm.cmd run dev
```

Open `http://localhost:8080`.

## Curator Studio

```powershell
npm.cmd run admin
```

Open `http://127.0.0.1:4177/`. The studio is available only on this computer.

Use it to:

- create, edit or delete artworks
- change collection assignments
- upload JPEG, PNG or WebP artwork images
- create, edit or delete recognition records
- edit artist profile and site contact details
- create a dated local backup
- rebuild the static website

Artwork edits update `content/artworks.json`, synchronize `data.js`, and become public only after the Build website action and publication upload.

## Build

```powershell
npm.cmd run build
```

Eleventy writes the static website into `_site/`.

## Backup

Before major changes:

1. Copy the whole project folder to an external drive or cloud storage.
2. Keep master images and the project source in separate folders.
3. Prefer Git commits or dated ZIP backups.
4. Never use `_site/` as the only backup; it can be recreated.

## Publish

1. Review the local preview.
2. Run `npm.cmd run build`.
3. Upload only the contents of `_site/` to the static host.
4. Publishing is complete only after the host finishes uploading.
5. Test Home, Gallery, one artwork detail, About, Recognition and Contact on the live website.
