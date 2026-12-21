import json, re

with open("content/artworks.json", "r", encoding="utf-8-sig") as f:
    data = json.load(f)

# 1. Rebuild artwork-details.json so Year Created updates on work.html
details = {}
for col_id, items in data.get("works", {}).items():
    for idx, item in enumerate(items):
        entry = {
            "title": item.get("title", ""),
            "year": item.get("year", ""),
            "medium": item.get("medium", ""),
            "dimensions": item.get("dimensions", ""),
            "notes": item.get("notes", "")
        }
        details[f"{col_id}/{idx}"] = entry
        if item.get("explicitId"):
            details[f"{col_id}/{item['explicitId']}"] = entry

with open("artwork-details.json", "w", encoding="utf-8") as f:
    json.dump(details, f, indent=2, ensure_ascii=False)

# 2. Sync data.js
with open("data.js", "r", encoding="utf-8-sig") as f:
    js_text = f.read()

for col_id, items in data.get("works", {}).items():
    col_json = json.dumps(items, indent=2, ensure_ascii=False)
    indented = "\n".join("  " + line if i > 0 else line for i, line in enumerate(col_json.splitlines()))
    m = re.search(rf'(?:"{re.escape(col_id)}"|\b{re.escape(col_id)})\s*:\s*\[', js_text)
    if m:
        start_b = m.end() - 1
        depth = 0
        for i in range(start_b, len(js_text)):
            if js_text[i] == "[": depth += 1
            elif js_text[i] == "]":
                depth -= 1
                if depth == 0:
                    prefix = f'"{col_id}"' if m.group(0).lstrip().startswith('"') else col_id
                    js_text = js_text[:m.start()] + f"{prefix}: {indented}" + js_text[i+1:]
                    break

with open("data.js", "w", encoding="utf-8") as f:
    f.write(js_text)

print("Synced artwork-details.json and data.js!")
