import test from 'node:test';
import assert from 'node:assert/strict';
import {openLedger,today} from './ledger.mjs';
import {inventory} from './inventory.mjs';
import {interpretAI} from './ai.mjs';
test('production records measured quantities in distinct units',()=>{
 const l=openLedger(':memory:'),s=inventory(l.db);
 const seed=s.product({name:'Sarson seed',unit:'kg',category:'raw'});
 const oil=s.product({name:'Sarson oil',unit:'litre',category:'oil'});
 s.movement({date:today(),kind:'opening',moves:[{product:seed,direction:'in',qty:'100'}]});
 s.movement({date:today(),kind:'production',moves:[{product:seed,direction:'out',qty:'40.5'},{product:oil,direction:'in',qty:'12'}]});
 assert.equal(s.snapshot().products.find(p=>p.id===seed).quantity,59500);
 assert.equal(s.snapshot().products.find(p=>p.id===oil).quantity,12000);
 assert.throws(()=>s.movement({date:today(),kind:'out',moves:[{product:seed,direction:'out',qty:'100'}]}));
 assert.equal(s.snapshot().batches.length,2);l.db.close();
});
test('AI requires explicit opt in',async()=>{await assert.rejects(()=>interpretAI('test',false),/consent/);});
