import {mkdir,copyFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {offlineManifest,manifestSource} from './prepare-pwa.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const manifest=await offlineManifest();
await writeFile(path.join(root,'dist/offline-manifest.js'),manifestSource(manifest));
// This folder is generated exclusively by this script and contains public files.
const output=path.join(root,'outputs/site');
await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
const files=[...new Set([...manifest.shell,...manifest.assets,'/sw.js','/offline-manifest.js','/dino/three.LICENSE'])].filter(url=>url!=='/');
for(const url of files){
 const relative=url.slice(1),target=path.join(output,relative);
 await mkdir(path.dirname(target),{recursive:true});await copyFile(path.join(root,'dist',relative),target);
}
console.log(`Static release ready: ${output} (${files.length} files)`);
