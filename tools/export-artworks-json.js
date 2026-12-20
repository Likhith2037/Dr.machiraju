const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.resolve(__dirname, "..");
const text = fs.readFileSync(path.join(root, "data.js"), "utf8");
const window = {
  MachirajuArtworkNumbers: { resolve: () => null }
};

vm.runInNewContext(text, {
  window,
  console,
  URL,
  JSON,
  Math,
  decodeURIComponent,
  encodeURIComponent
});

const catalog = {
  collections: window.SITE_DATA.COLLECTIONS.map(collection => ({
    id: collection.id,
    name: collection.name,
    category: collection.category,
    description: collection.description,
    cover: collection.cover
  })),
  works: window.SITE_DATA.WORKS
};

fs.writeFileSync(
  path.join(root, "content", "artworks.json"),
  JSON.stringify(catalog, null, 2) + "\n",
  "utf8"
);

const count = Object.values(catalog.works).reduce((total, works) => total + works.length, 0);
console.log(`Exported ${count} artworks across ${catalog.collections.length} collections.`);
