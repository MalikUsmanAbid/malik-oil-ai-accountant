import test from 'node:test';
import assert from 'node:assert/strict';
import {openLedger,paisa,today} from './ledger.mjs';
test('money uses integer paisa',()=>{assert.equal(paisa('35,000.25'),3500025);assert.throws(()=>paisa('0'));assert.throws(()=>paisa('1.001'));});
test('consolidated sale remains unallocated and balances',()=>{const l=openLedger(':memory:');const id=l.draft({date:today(),kind:'sale',amount:'35000'});l.post(id);const s=l.snapshot();assert.equal(s.entries[0].settlement,'unknown');assert.equal(s.lines.reduce((n,x)=>n+x.debit-x.credit,0),0);assert.ok(s.lines.some(x=>x.account==='Unallocated settlement'));assert.throws(()=>l.post(id));l.reverse(id,'Correction');const z=l.snapshot();assert.equal(z.lines.reduce((n,x)=>n+x.debit-x.credit,0),0);assert.equal(z.entries[0].status,'reversed');assert.throws(()=>l.reverse(id,'Again'));l.db.close();});
test('credit requires a party and payments require settlement',()=>{const l=openLedger(':memory:');assert.throws(()=>l.draft({date:today(),kind:'sale',amount:'50',settlement:'credit'}));assert.throws(()=>l.draft({date:today(),kind:'receipt',amount:'50'}));l.db.close();});
