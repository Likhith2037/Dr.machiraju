"use strict";
const path=require("node:path"),fs=require("node:fs");
const c=JSON.parse(fs.readFileSync(path.resolve(__dirname,"../content/artworks.json"),"utf8").replace(/^\uFEFF/,""));
console.log("Using authoritative content/artworks.json: "+Object.values(c.works).reduce((n,a)=>n+a.length,0)+" artworks. No reverse export performed.");
