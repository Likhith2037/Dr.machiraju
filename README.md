# Dr. Machiraju — Digital Art Archive · DESIGN PREVIEW

**This folder is a design concept only. It is not the public website and must not be published.**
No files in `../drmachiraju-new/` have been changed.

## What to review

Open `index.html` in a browser, then use the top navigation or the **Design review** links in the footer to move between screens. Nothing requires a server or build step.

| File | Screen | What to look at |
| --- | --- | --- |
| `index.html` | Homepage | Museum-wall hero, artist introduction, featured collections, selected works, archive pillars |
| `gallery.html` | Gallery | All 18 collections from the live site, with working category filter chips |
| `artworks.html` | Artworks | 18 published images plus 2 supplied works, searchable/filterable catalogue with illustrative archive IDs |
| `melakarta-raagalu.html` | **Melakarta Raagalu (new)** | All 72 works from the live series, shown in full with supplied medium and size |
| `artwork.html` | Artwork detail | Single-work presentation, metadata panel, enquiry call to action |
| `artwork-untitled-2022.html` | New Abstract work | Full-view detail for the supplied 2022 acrylic, with its own record |
| `artwork-revolt-1970.html` | Revolt | Full-view detail for the supplied 1970 oil on canvas, with its own record |
| `collect.html` | Collect | Enquiry process, originals vs planned prints, catalogue standard |
| `recognition.html` | **Recognition (new)** | How awards, honours and newspaper articles would be archived and shown |
| `about.html` | About Me | Biography, including painting from age seven and the honours/press records |
| `contact.html` | Contact | Enquiry form design and the studio's real contact details |

## What changed in this round

### 1. Content write-up
- Corrected: **Dr. Machiraju began painting at the age of seven.** This now appears on the homepage, Artworks statistics, About Me and the hero image caption area.
- Added: honours from national leaders and the existence of newspaper articles — stated only as facts you supplied, with **no invented award names, years, leaders, headlines or artwork facts**.
- Removed invented painting mediums and work counts. Cards now carry verified published titles and source-image sizes; unknown years, physical dimensions and prices are shown as **“To be documented”**.
- Changed the hero statistics to: 7 (began at age), 1,000+ artworks, 18 collections, many national honours.

### 2. Full artwork images
Every card and frame now uses `object-fit: contain` with a soft paper mat, so the **whole painting is visible** — no cropped edges of colour. All 18 artwork images from the published gallery are used on the Artworks page; all 18 collection covers are used on Gallery.

### 3. New Recognition tab
A dedicated screen answers: how do we archive awards and press, and how do we use them to highlight achievements? It contains record slots, a four-step archiving method, a press-record pattern and four ways to use the material on the site.

### 4. The dark “black” tab in navigation
That was the **Enquire button**, not a page tab. It was styled with a dark background like the other nav items, so it looked like a sixth section. It is now **gold** to read clearly as a call to action. Its job is to take visitors straight to the enquiry form from any screen.

### 5. The box under the hero artwork
That is a **museum wall label** — the small card that sits beside a framed painting in a gallery. It is **not mandatory**. Its purposes in this design are:

- to identify the featured work and its series;
- to demonstrate the archive idea immediately (a permanent reference, `DM-000001`, rather than a loose caption);
- to show that unknown details are marked “in preparation” instead of invented.

It is an optional design element. It can be removed, reduced to a single line under the frame, or moved to the artwork detail page if you prefer. In the HTML it is marked with an `OPTIONAL MUSEUM LABEL` comment.

### 6. Verified artwork metadata
- Each of the 18 preview images was matched to its live gallery record by image dimensions (and by direct image comparison for the resized Abstract cover). The Artworks cards now show the **published title** and a clearly labelled **source-image pixel size**.
- These pixel sizes are the dimensions of the gallery image files. They are **not physical artwork dimensions**; physical size remains “To be documented”.
- The featured/detail work is now named **Charkravaakamu**, its verified title in the Melakarta Raagalu gallery. The detail page separates “Source image” from “Dimensions”; the medium and 24 × 30 inch size are now shown as **details supplied for the series**, while the creation year remains to be documented.
- The Instagram profile `drmachirajuarts` describes Dr. Machiraju as **Artist • Doctor • Author** and states **“72 Melakarta Raagalu Series / Original Oils on Canvas”**. This is used only as series/profile context, not as a per-work claim.
- A complete record found on the live Culture page and Instagram is **The Devotion — 2010, oil on art paper, 36 × 28 cm, unframed**. It is not one of the 18 preview images, so it is recorded here as a source finding rather than added as a card.
- Other Instagram posts describe Melakarta works as expressing Indian classical music through colour and form, and invite DMs for Ganapathi availability, size and purchase details. No per-work physical dimensions were published in those posts.

### 7. New Abstract work supplied for review
- Added the supplied image as a new **Abstract** card in `artworks.html` (`DM-000019`) and a dedicated full-view page, `artwork-untitled-2022.html`.
- Details shown exactly as supplied: **acrylic on canvas, not framed, 2022, abstract, 4–5 ft**. The size is labelled “as supplied” because exact width and height were not specified.
- The title **“Untitled — 2022”** is the placeholder approved for this preview; no permanent title has been invented.
- The supplied image is 1023 × 1280 px and is labelled as a **source image**, not as the physical artwork size. It is shown in full with `object-fit: contain`.
- A second supplied work, **Revolt**, was added as `DM-000020` with its own page, `artwork-revolt-1970.html`.
- Revolt details shown: **oil on canvas, framed, 1970, size “2-212” as supplied**. The shorthand is recorded verbatim because the exact width and height were not confirmed.
- Revolt's supplied image is 1600 × 1251 px and is also shown in full with `object-fit: contain`.
- A silent **detail zoom** was added to `artwork-revolt-1970.html`: the full work starts visible, then a 10-second camera-style push-in moves toward the centre. It has Play/Pause, Replay and a live status, and uses the supplied image unchanged.
- The video-generation service was unavailable in this environment, so the effect is produced locally with CSS/JS rather than a rendered MP4. No external footage, music or altered image is used.
- Website use calls for short **5–10 second** clips only; a 60-second gallery reel was not approved for this site.
- Zoom is enabled only for **selected works**: the 10-second detail film and click-to-enlarge lightbox are on **Revolt** and **Untitled — 2022** only. Published gallery images remain non-zoomable in this preview.

### 8. Complete Melakarta Raagalu series
- Added a dedicated page, `melakarta-raagalu.html`, with **all 72 images** downloaded from `https://drmachiraju.com/gallery/melakarta-raagalu/`.
- Files are copied into `assets/img/melakarta/` with their original published filenames. Every image is shown in full with `object-fit: contain`; no colour edges are cropped.
- Artist-supplied series details: **oil on canvas** and **24 × 30 inches each**. These are shown on all 72 cards, the series hero, the Gallery card and the Charkravaakamu detail page.
- Titles follow the live gallery. The two filename-only images (`Img-1`, `Img-2`) are marked **“To be documented”**, with the published filename kept in the card note for traceability.
- The serial number printed on each painting was read from the bottom label and the cards are now **ordered by that artwork number**, not by the live gallery order. The Charkravaakamu detail page also shows its printed number, **16 / 72**.
- Numbers 36 and 44 are the only ones not readable in the 72 images. `Img-1` and `Img-2` are therefore left at the end with “Number to be documented” until the artist confirms which is which.
- `Img-2` has a printed size note of **22 × 28 in**, while the supplied series size is **24 × 30 in**. The card records both and marks the difference for verification; no other work was changed.
- Source-image pixel sizes are labelled as image sizes, not physical dimensions. Years, availability and prices remain to be documented.
- The works are presented on the series page only; they were not added to the 20-card Artworks catalogue. The Melakarta works keep the selected-only zoom rule — no zoom was added to them.

## Archiving awards and newspaper articles — proposed method

The full design is on `recognition.html`. Three images were supplied directly: `3.jpeg`, `13.jpeg`, and `22.jpeg` (copied to `assets/img/recognition/`). `14.jpeg` was removed from this preview. For `3.jpeg`, the OCR draft (Rangareya Medical College Old Students’ Association, felicitation/congratulation letter) is kept as drafted pending your confirmation. For `13.jpeg`, details are marked “to be shared later”. For `22.jpeg`, the note reads “Jilla lo velugu techena chitrakalakarudu. (Year to be confirmed later.)” These are review placeholders (text with images), not published facts. Images are shown in full with `object-fit: contain`; no zoom is enabled.

1. **Gather the originals** — certificates, citations, trophies, presentation photographs and newspaper clippings. Keep them together in an acid-free folder.
2. **Digitise** — scan flat documents at 300–600 dpi; keep an untouched TIFF master and a smaller JPEG for the web. Photograph trophies from several angles.
3. **Log the details** in one spreadsheet with the same fields used for paintings:

   `ID · award name · year · presenter · event · city · citation · master file · web file · linked work · status`

   For press, add: `publication · date · edition · page · language · journalist · print/online · permission status`.
4. **Run OCR** on newspaper scans so text is searchable, then check it against the original — particularly names and Telugu text.
5. **Link** each record to the related artwork, series or exhibition, and keep two separate backups.
6. **Mark status honestly** — “to verify” until checked. Never fill an unknown year or name with a guess.

### Using them on the website
- A dedicated **Recognition** page (the new tab) as the single home for achievements.
- A short **achievements strip** on Home and About, where each phrase links to a real record.
- **Pull quotes** beside the relevant collection or artwork, with publication, date and link.
- An **exhibition and honours timeline** connecting awards, press and the works from that period.

**Permission note:** a newspaper article is copyrighted by its publisher. Keeping a scan in a private archive is fine; publishing the full scan requires written permission. A short attributed excerpt with a link is the safer first step. Permission status is a required field in every press record.

## Source of content

Content and imagery were taken from the artist's live site, <https://drmachiraju.com/>:

- **Gallery** — the 18 published collection names and cover/artwork images
- **Gallery collection pages and gallery covers** — the published titles or file names and source-image dimensions used for the 18 artwork cards; several titles are filename-style because that is how the live site lists them
- **About Me** — the artist's philosophy, achievements and portrait
- **Contact** — address, phone numbers, email and social profiles
- **Instagram** (`drmachirajuarts`) — profile bio and public post captions, used only for the statements described above
- **Your information** — painting from age seven, awards from leaders of India, newspaper articles in your possession, and the supplied 2022 Abstract work details
- **Supplied image** — `WhatsApp Image 2026-11-30 at 3.45.44 PM.jpeg`, copied into `assets/img/works/abstract-untitled-2022.jpeg` for review only
- **Supplied image** — `WhatsApp Image 2026-11-30 at 3.45.20 PM.jpeg`, copied into `assets/img/works/revolt-1970.jpeg` for review only

Archive IDs (`DM-000001` and so on), record statuses and availability are **illustrative design content** — they are not claims about real artwork records. Published titles and source-image pixel sizes are taken from the live site and are labelled as such.

## Design direction

| Decision | Rationale |
| --- | --- |
| Warm ivory paper and deep ink, with restrained gold and oxblood | A quiet, museum-like setting that lets the paintings carry the colour |
| Cormorant Garamond display type + Inter interface type | Editorial art-book feel with clear, modern usability |
| Full images inside paper mats, never cropped | The complete composition and all colour edges stay visible |
| Permanent archive reference on every work card and page | Identity does not depend on a title or an uncertain creation year |
| Verification states shown openly (“To be documented”, “To verify”) | Unknown metadata is never invented |
| Gold Enquire button instead of a dark nav item | Clearly separates a call to action from a page tab |
| Recognition as its own tab | Achievements are easy to find without cluttering artwork pages |
| "Design preview — not for publication" banner and footer note | Prevents this concept being mistaken for a live site |

## Interactive elements included in the preview

- Mobile menu, scroll reveals and a lightbox limited to selected works
- Collection filter chips on Gallery
- Search and filters on Artworks (20 cards); complete 72-work Melakarta series on its own page
- Enquiry page pre-fills the subject/message when opened from an artwork detail link
- The contact form is deliberately non-functional and says so when submitted

## Before implementation — approval checklist

- [ ] Overall visual direction approved
- [ ] Homepage section order and hero museum label: keep / shorten / remove
- [ ] Navigation labels and page set, including the new Recognition tab
- [ ] “Painting from age seven” and 1,000+ artworks wording approved
- [ ] Gallery categories and full-image card layout approved
- [ ] Catalogue filters and metadata fields approved
- [ ] Recognition page: record fields and presentation approved
- [ ] Original award certificates and citations supplied for scanning
- [ ] Newspaper articles supplied, with publication/date/page noted
- [ ] Permission confirmed before publishing any full newspaper scan
- [ ] Biography edit approved by Dr. Machiraju
- [ ] Published titles approved, including which filename-style titles to mark “To be documented”
- [ ] Source-image pixels clearly separated from physical artwork dimensions
- [ ] Years, physical dimensions and prices supplied from the artist's records
- [ ] The Devotion record (2010; oil on art paper; 36 × 28 cm; unframed) confirmed for the archive
- [ ] Exact width and height confirmed for the new 2022 Abstract work (currently “4–5 ft as supplied”)
- [ ] Exact width and height confirmed for Revolt (currently “2-212 as supplied”)
- [ ] Revolt detail zoom reviewed (10-second silent push-in; no rendered video file)
- [ ] 72-work Melakarta Raagalu series page reviewed (oil on canvas, 24 × 30 in each)
- [ ] Printed artwork numbers confirmed, including which untitled image is No. 36 and which is No. 44
- [ ] `Img-2` size discrepancy resolved (image label 22 × 28 in versus supplied 24 × 30 in)
- [ ] Captions and permission confirmed for the supplied achievement images: 3.jpeg kept as drafted (confirm issuer/purpose), 13.jpeg details shared later, 22.jpeg note “Jilla lo velugu techena chitrakalakarudu” (confirm year/publication). 14.jpeg removed from preview.
- [ ] Domain name confirmed
- [ ] Permission to republish photographs confirmed

## Next step after approval

Only after written approval should this design be turned into a production build. The blueprint calls for the archive to be built first: permanent IDs, verified metadata, private master files and bulk-import tooling before public pages are generated.
