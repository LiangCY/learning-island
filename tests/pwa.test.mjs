import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {offlineManifest,manifestSource} from '../scripts/prepare-pwa.mjs';

test('离线清单覆盖所有发布文件且版本对应当前内容，排除历史未发布素材',async()=>{
 const generated=await offlineManifest();
 assert.equal(await readFile(new URL('../dist/offline-manifest.js',import.meta.url),'utf8'),manifestSource(generated),'发布前运行 npm run prepare:pwa');
 assert.ok(generated.shell.includes('/app.js'));assert.ok(generated.shell.includes('/gomoku-worker.js'));assert.ok(generated.shell.includes('/backup.js'));assert.ok(generated.shell.includes('/poetry-data.js'));assert.ok(generated.shell.includes('/dino/museum.js'));assert.ok(generated.shell.includes('/'));
 assert.ok(generated.assets.includes('/assets/companions/fox-v3.png'));
 assert.ok(!generated.assets.some(file=>file.startsWith('/assets/games/')||file.startsWith('/assets/cards/zootopia/')));
 const manifest=JSON.parse(await readFile(new URL('../dist/manifest.webmanifest',import.meta.url),'utf8'));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');
 for(const icon of manifest.icons){assert.ok(generated.shell.includes(icon.src));const bytes=await readFile(new URL('../dist'+icon.src,import.meta.url));assert.equal(bytes.readUInt32BE(0),0x89504e47);}
});
