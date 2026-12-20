const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const catalogPath = path.join(root, "content", "artworks.json");
const dataPath = path.join(root, "data.js");

const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
let data = fs.readFileSync(dataPath, "utf8");
const marker = "var WORKS =";
const start = data.indexOf(marker);

if (start < 0) throw new Error("Could not find 'var WORKS =' in data.js");

const braceStart = data.indexOf("{", start);
let depth = 0;
let quote = "";
let end = -1;

for (let i = braceStart; i < data.length; i++) {
  const char = data[i];
  if (quote) {
    if (char === quote && data[i - 1] !== "\\") quote = "";
    continue;
  }
  if (char === '"' || char === "'" || char === "`") {
    quote = char;
    continue;
  }
  if (char === "{") depth++;
  if (char === "}") {
    depth--;
    if (depth === 0) {
      end = i + 1;
      break;
    }
  }
}

if (end < 0) throw new Error("Could not find the end of the WORKS object");

const formatted = JSON.stringify(catalog.works, null, 2);
data = data.slice(0, braceStart) + formatted + data.slice(end);
fs.writeFileSync(dataPath, data, "utf8");
console.log("Synced content/artworks.json into data.js.");
