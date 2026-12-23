"use strict";
const path=require("node:path"),engine=require("./catalogue-engine.cjs");
const root=path.resolve(__dirname,"..");
try { const result=engine.save(root,engine.readJson(path.join(root,"content/artworks.json"))); console.log("Generated visitor catalogue: "+result.count+" artworks."); if(result.missing.length)console.log(result.missing.length+" missing local image path(s); see _local/catalogue-missing-images.json"); }
catch(error){console.error(error.message);process.exitCode=1;}
