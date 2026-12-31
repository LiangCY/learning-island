import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {randomId} from '../dist/ids.js';
test('HTTPS 和局域网 HTTP 都能生成标准 UUID，练习和游戏可正常新建',()=>{
 assert.equal(randomId({randomUUID:()=> 'native-id'}),'native-id');
 const crypto={getRandomValues:array=>webcrypto.getRandomValues(array)};
 const values=new Set(Array.from({length:100},()=>randomId(crypto)));
 assert.equal(values.size,100);
 for(const id of values)assert.match(id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
});
