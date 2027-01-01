import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Transparent sprites use either an extended WebP header or a lossless bitstream.
export function spriteSize(src){
 const bytes=readFileSync(new URL(src,new URL('../dist/',import.meta.url)));
 assert.equal(bytes.toString('ascii',0,4),'RIFF',src);
 assert.equal(bytes.toString('ascii',8,12),'WEBP',src);
 const chunk=bytes.toString('ascii',12,16);
 if(chunk==='VP8L'){
  assert.equal(bytes[20],0x2f,src);
  const bits=bytes.readUInt32LE(21);
  assert.ok(bits & (1<<28),'Missing alpha: '+src);
  return [(bits & 0x3fff)+1,((bits>>>14) & 0x3fff)+1];
 }
 assert.equal(chunk,'VP8X',src);
 assert.ok(bytes[20] & 0x10,'Missing alpha: '+src);
 return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
}
