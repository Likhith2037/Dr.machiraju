import os, re, json, html, shutil, zipfile, struct, glob

def get_image_size(path):
    with open(path, "rb") as f:
        data = f.read()
    if data[:2] == b"\xff\xd8":
        i = 2
        while i < len(data) - 9:
            if data[i] == 0xFF and data[i+1] in (0xC0, 0xC1, 0xC2):
                h, w = struct.unpack(">HH", data[i+5:i+9])
                return int(w), int(h)
            if data[i] == 0xFF and data[i+1] != 0xFF:
                seg_len = struct.unpack(">H", data[i+2:i+4])[0]
                i += 2 + seg_len
            else:
                i += 1
    elif data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        w, h = struct.unpack(">II", data[16:24])
        return int(w), int(h)
    return 800, 600

def sanitize_filename(fname):
    stem, ext = os.path.splitext(fname)
    stem = re.sub(r"-copy\s*\(\d+\)$", "", stem, flags=re.I)
    stem = re.sub(r"\s*\(\d+\)$", "", stem)
    stem = re.sub(r"[^A-Za-z0-9._-]+", "_", stem).strip("_")
    return f"{stem}{ext.lower()}"

def format_title(stem):
    if re.match(r"^(IMG|DSC|PXL|PHOTO)[_-]?\d+", stem, re.I):
        return stem
    return stem.replace("_", " ").replace("-", " ").title()

def main():
    with open("content/artworks.json", "r", encoding="utf-8-sig") as f:
        artworks_data = json.load(f)

    valid_cols = list(artworks_data.get("works", {}).keys())
    downloads_dir = os.path.join(os.environ["USERPROFILE"], "Downloads")
    zips = sorted(glob.glob(os.path.join(downloads_dir, "*.zip")), key=os.path.getmtime, reverse=True)

    if not zips:
        print("No .zip files found in Downloads.")
        return

    print("\n=== AVAILABLE COLLECTION TILES ===")
    print(", ".join(valid_cols))
    print("==================================\n")

    valid_exts = {".jpg", ".jpeg", ".png", ".webp"}
    any_updated = False

    for zp in zips:
        zname = os.path.basename(zp)
        # Auto-suggest collection if zip filename matches a collection ID
        stem_guess = re.sub(r"[^a-z0-9-]+", "-", os.path.splitext(zname)[0].lower()).strip("-")
        auto_match = next((c for c in valid_cols if c == stem_guess or c in stem_guess or stem_guess in c), "")

        prompt = f"Zip: '{zname}' -> Enter collection tile ID"
        if auto_match:
            prompt += f" [Press Enter for '{auto_match}', or type ID / 'skip']"
        else:
            prompt += " [type ID or 'skip']"
        choice = input(prompt + ": ").strip().lower()

        if choice == "skip" or (not choice and not auto_match):
            print(f"  Skipped {zname}\n")
            continue

        col_id = choice if choice else auto_match
        if col_id not in valid_cols:
            print(f"  Invalid tile '{col_id}'. Must be one of: {', '.join(valid_cols)}\n")
            continue

        # Detect existing folder capitalization under assets/img/
        img_root = os.path.join("assets", "img")
        existing_dirs = os.listdir(img_root) if os.path.isdir(img_root) else []
        match_dir = next((d for d in existing_dirs if d.lower() == col_id), None)
        folder_name = match_dir if match_dir else col_id
        dest_dir = os.path.join(img_root, folder_name)
        os.makedirs(dest_dir, exist_ok=True)

        temp_dir = os.path.join(os.environ["TEMP"], f"batch_{col_id}")
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir)
        with zipfile.ZipFile(zp, "r") as zf:
            zf.extractall(temp_dir)

        copied_files = []
        for root, _, files in os.walk(temp_dir):
            for f in sorted(files):
                if os.path.splitext(f)[1].lower() not in valid_exts:
                    continue
                clean_name = sanitize_filename(f)
                target_fs = os.path.join(dest_dir, clean_name)
                if not os.path.exists(target_fs):
                    shutil.copy2(os.path.join(root, f), target_fs)
                copied_files.append(clean_name)

        copied_files = sorted(set(copied_files))
        col_list = artworks_data["works"][col_id]
        seen_bases = {os.path.basename(x.get("full", "")).lower() for x in col_list}
        seen_bases |= {os.path.splitext(b)[0].replace("-copy", "") for b in seen_bases}
        seen_ids = {str(x.get("explicitId", "")).lower() for x in col_list}

        added_json = 0
        for fname in copied_files:
            stem = os.path.splitext(fname)[0]
            norm = stem.lower().replace("-copy", "")
            if fname.lower() in seen_bases or norm in seen_bases:
                continue

            w, h = get_image_size(os.path.join(dest_dir, fname))
            rel_url = f"assets/img/{folder_name}/{fname}"
            exp_id = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")
            if exp_id in seen_ids:
                exp_id = f"{exp_id}-{col_id}"

            col_list.append({
                "title": format_title(stem),
                "full": rel_url,
                "thumb": rel_url,
                "size": {"w": w, "h": h},
                "year": "",
                "explicitId": exp_id
            })
            seen_bases.update([fname.lower(), norm])
            seen_ids.add(exp_id)
            added_json += 1

        # Update HTML cards in artworks.html for this collection
        col_meta = next((c for c in artworks_data.get("collections", []) if c.get("id") == col_id), None)
        col_label = col_meta["name"] if col_meta and "name" in col_meta else col_id.replace("-", " ").title()

        with open("artworks.html", "r", encoding="utf-8-sig") as f:
            page_html = f.read()

        card_pattern = re.compile(rf'<a\b[^>]*data-collection="{re.escape(col_id)}"[^>]*>.*?</a>', re.DOTALL | re.IGNORECASE)
        existing_cards = list(card_pattern.finditer(page_html))
        if not existing_cards:
            existing_cards = list(re.finditer(r'<a\b[^>]*class="art-card"[^>]*>.*?</a>', page_html, re.DOTALL | re.IGNORECASE))

        existing_blob = "\n".join(m.group(0) for m in existing_cards)
        existing_srcs = {os.path.basename(s.split("?")[0]).lower().replace("-copy", "") for s in re.findall(r'<img[^>]+src="([^"]+)"', existing_blob)}

        orders = [int(x) for x in re.findall(r'data-order="(\d+)"', page_html)]
        next_order = (max(orders) + 1) if orders else 200
        id_suffix = f"-{col_id}"
        if existing_cards:
            sm = re.search(r'data-id="\d+(-[^"]+)"', existing_cards[0].group(0))
            if sm:
                id_suffix = sm.group(1)

        new_cards = []
        for idx, item in enumerate(col_list):
            fn = os.path.basename(item.get("full", "").split("?")[0]).lower()
            norm_fn = fn.replace("-copy", "")
            if not norm_fn or norm_fn in existing_srcs:
                continue
            existing_srcs.add(norm_fn)

            title = html.escape(item.get("title", fn))
            img_src = html.escape(item.get("thumb") or item.get("full"))
            medium = html.escape(item.get("medium") or "Medium to be confirmed")

            card = (
                f'<a class="art-card" href="work.html?collection={html.escape(col_id)}&amp;work={idx}" '
                f'data-category="{html.escape(col_id)}" data-collection="{html.escape(col_id)}" '
                f'data-id="{idx}{id_suffix}" data-order="{next_order}" aria-label="Open {title} details">'
                f'<div class="art-card-media">'
                f'<img src="{img_src}" alt="{title} — {html.escape(col_label)} by Dr. Machiraju" loading="lazy" decoding="async">'
                f'</div>'
                f'<div class="art-card-meta">'
                f'<p class="art-card-tag">{html.escape(col_label)} · ID #{next_order}</p>'
                f'<h3>{title}</h3>'
                f'<p class="art-card-sub">{medium}</p>'
                f'</div></a>'
            )
            new_cards.append(card)
            next_order += 1

        if existing_cards and new_cards:
            insert_pos = existing_cards[-1].end()
            page_html = page_html[:insert_pos] + "\n        " + "\n        ".join(new_cards) + page_html[insert_pos:]
            with open("artworks.html", "w", encoding="utf-8") as f:
                f.write(page_html)

        print(f"  [{col_id}] Extracted {len(copied_files)} imgs -> Added {added_json} JSON entries & {len(new_cards)} HTML cards.\n")
        any_updated = True

    if any_updated:
        with open("content/artworks.json", "w", encoding="utf-8") as f:
            json.dump(artworks_data, f, indent=2, ensure_ascii=False)
        print("Saved content/artworks.json!")

if __name__ == "__main__":
    main()
