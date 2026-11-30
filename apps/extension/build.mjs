import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
import {writeBrandIcon} from "../../scripts/mobile-assets.mjs";
await mkdir("../../dist/extension",{recursive:true});
await writeBrandIcon("../mobile/assets/icon.png",1024);
for(const size of [16,32,48,128])await writeBrandIcon("../../dist/extension/icon-"+size+".png",size);
await build({entryPoints:["src/background.ts","src/content.ts","src/sidepanel.ts"],outdir:"../../dist/extension",bundle:true,format:"iife",target:"chrome116"});
await build({entryPoints:["src/mobile-bridge.ts"],outfile:"../../dist/mobile-bridge.js",bundle:true,format:"iife",target:"es2020"});
for(const file of ["manifest.json","sidepanel.html","sidepanel.css"])await copyFile(file,"../../dist/extension/"+file);
