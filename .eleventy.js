'use strict';
const fs = require('node:fs');
module.exports = function (config) {
  // This is a static site. Never render documentation, environments, or local admin files.
  config.setTemplateFormats([]);
  for (const file of [
    '*.html', '*.css', '*.js',
    'assets', 'content',
    'artwork-details.json', 'catalogue-version.json', 'endaro-images.json',
    'robots.txt', 'sitemap.xml'
  ]) config.addPassthroughCopy(file);
  // Recognition uses a few public scripts/styles from the historical archive.
  for (const file of [
    'machiraju-website-archive/archive-widget.css',
    'machiraju-website-archive/archive-data.js',
    'machiraju-website-archive/archive-widget.js'
  ]) if (fs.existsSync(file)) config.addPassthroughCopy(file);
  for (const dir of ['.venv/**', '_local/**', '_site/**', 'uploads/**', 'docs/**', 'node_modules/**']) config.ignores.add(dir);
  return {dir: {input: '.', output: '_site'}};
};