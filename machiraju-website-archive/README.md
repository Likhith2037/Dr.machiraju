# Dr. Machiraju — separated website archive

Open archive-preview.html in a browser to review the separated records. This is a standalone preview and an optional component for your existing website; the existing website has not been changed.

There are 56 exported items: 19 newspaper/press clippings, 19 photographs, 8 letters, 3 invitations, 2 certificates, 2 participant-list documents, 2 paintings, and 1 handwritten note. Eight items are excluded from the default preview pending relevance review; all remain in the files and review catalogue.

## Files

- assets/press/: newspaper clippings, each saved separately.
- assets/certificates/, assets/letters/, assets/invitations/, assets/documents/: supporting records kept separate from newspaper coverage.
- assets/photographs/: separate archival photographs, keeping handwritten captions where available.
- assets/artworks/: both paintings retained in full, including their frames.
- originals/: all 15 supplied files, unchanged, renamed page-01.webp through page-15.webp. The catalogue maps these names to the original upload names.
- catalogue.csv and catalogue.json: titles, category, available date evidence, crop coordinates, original page, source Library ID, and review notes for every record.
- review-catalogue.html: owner review view of all 56 items, including excluded fragments and caption/date notes.
- archive-data.js, archive-widget.js, archive-widget.css: optional static website component.

English record titles are descriptive catalogue labels, not translations or confirmed original headlines unless expressly supported in the source. No full transcription or translation is claimed. Unknown dates remain Undated. Dates drawn from handwriting are identified in the catalogue review notes. Some supplied images already cut off document edges; those missing areas have not been reconstructed.

Newspaper photographs and their captions remain together. A clipping's multiple columns remain together when they appear to belong to one article. Clearly separate mounted items are exported individually. Potentially unrelated neighbouring news and the loose annotation are saved for completeness but excluded from the default public preview using publish=false. Review those flags in the catalogue before choosing to add them.

The files preserve the source appearance and resolution. ImageMagick performed extraction and exact right-angle rotations. Outside a slanted document boundary, neighbouring content is masked white; text and photographs inside the boundary were not enhanced, generated, translated, deskewed or perspective-warped. Crops use lossless WebP encoding. Small or blurred original print cannot become readable through cropping alone.

## Add to your existing website

1. Copy this whole directory beside recognition.html and name the directory machiraju-website-archive.
2. Add this stylesheet link inside the page's head, after your existing stylesheets:

```html
<link rel="stylesheet" href="machiraju-website-archive/archive-widget.css">
```

3. Add the following section at the desired location inside your existing Professional Work or Press Archive area. Keep the site header/navigation, footer, and existing images in place:

```html
<section data-machiraju-archive></section>
```

4. Add these two scripts, in this order, just before the closing body tag:

```html
<script src="machiraju-website-archive/archive-data.js"></script>
<script src="machiraju-website-archive/archive-widget.js"></script>
```

The component locates its images relative to its own script, so image paths work from the preview and your existing page. It adds category/year filters, search, sorting, Load more, and an image viewer with zoom, download, Escape-to-close, and focus restoration. It does not edit the site's navigation or existing archive. Placing it alongside an older archive can show duplicate records; merge those records deliberately after comparing their source images.

To add just one crop to an existing card instead, use its file path from the catalogue. Retain the original proportions:

```html
<a href="machiraju-website-archive/assets/press/002-telugu-art-exhibition-report.webp" target="_blank" rel="noopener">
  <img src="machiraju-website-archive/assets/press/002-telugu-art-exhibition-report.webp"
       alt="Telugu report on an art exhibition"
       loading="lazy" style="max-width:100%;height:auto">
</a>
```

## Before publishing captions

Confirm newspaper names and dates from readable originals; distinguish event years from publication years. Confirm spellings and roles in handwritten captions. The 1966 correspondence is signed by a secretary for A. Nageswara Rao, not presented as A. Nageswara Rao's personal signature. The medical-camp certificate identifies Andhra Pradesh Vikalangula Co-Operative Corporation, not the different bank named in previous draft website copy. The conference portrait presentation has a date discrepancy requiring review. Painting titles, dimensions and dates remain unassigned.

For future additions, update catalogue.json and regenerate archive-data.js using the same array prefixed with window.MACHIRAJU_ARCHIVE_ITEMS = and followed by a semicolon. catalogue.csv is a review/export copy, not loaded by the widget.

## Validation

All 56 exports were checked against the sources: original pixels inside each retained document region match exactly, and both paintings are byte-for-byte copies. Crop contact sheets were visually inspected and one boundary adjusted to exclude neighbouring news. Catalogue references and file hashes were checked. JavaScript syntax and archive filtering/search/sorting logic passed checks. An interactive browser run was unavailable because the installed Chromium launcher has no browser executable; check the viewer and responsive layout in your own browser before publishing.
