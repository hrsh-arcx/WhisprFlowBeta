import { build } from "esbuild";
import { mkdir, readdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { zipSync, strToU8 } from "fflate";
await mkdir("dist/downloads", { recursive: true });
await build({ entryPoints:["apps/server/src/index.ts"], outfile:"dist/server.mjs", bundle:true,
  platform:"node", format:"esm", target:"node22", packages:"bundle",
  banner:{ js:"import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
const files = {};
for (const file of await readdir("dist/extension")) files[file] = new Uint8Array(await readFile("dist/extension/" + file));
files["INSTALL.txt"] = strToU8("Extract this folder, open chrome://extensions, enable Developer mode, and Load unpacked. See the repository README.");
await writeFile("dist/downloads/bolsetu-extension.zip", zipSync(files));
await mkdir("artifacts",{recursive:true});
await copyFile("dist/downloads/bolsetu-extension.zip","artifacts/BolSetu-Chrome.zip");
await writeFile("apps/mobile/bridge.generated.ts", "export default " + JSON.stringify(await readFile("dist/mobile-bridge.js","utf8")) + ";\n");
console.log("Built server, web app, DOM bridge, and extension ZIP.");
