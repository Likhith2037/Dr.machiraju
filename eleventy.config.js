module.exports = function (eleventyConfig) {
  eleventyConfig.setTemplateFormats([]);
  eleventyConfig.addPassthroughCopy("*.html");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("*.css");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("*.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("*.json");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("*.xml");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("*.txt");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("assets");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("content");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.addPassthroughCopy("ai-search.js");
  eleventyConfig.addPassthroughCopy("artwork-details.json");
  eleventyConfig.ignores.add("_local/**");
  eleventyConfig.ignores.add("_site/**");
  eleventyConfig.ignores.add("node_modules/**");
  eleventyConfig.ignores.add("eleventy.config.js");
  eleventyConfig.ignores.add("package.json");
  eleventyConfig.ignores.add("package-lock.json");
  eleventyConfig.ignores.add("README.md");
  eleventyConfig.ignores.add("MAINTENANCE.md");

  return {
    dir: {
      input: ".",
      output: "_site",
      includes: "_includes",
      data: "_data"
    }
  };
};


