import test from 'node:test';
import assert from 'node:assert/strict';
import {openLedger,today} from './ledger.mjs';
import {inventory} from './inventory.mjs';
import {agent} from './agent.mjs';
function setup(){const ledger=openLedger(':memory:');const stock=inventory(ledger.db);return {ledger,bot:agent(ledger.db,ledger,stock)};}
test('chat requests missing fields and proposes without posting',async()=>{
 const {ledger,bot}=setup(),id=bot.start();
 const a=await bot.chat({conversationId:id,message:'Aaj sale record karo'});
 assert.equal(a.type,'ask');assert.equal(a.pending.kind,'sale');
 const b=await bot.chat({conversationId:id,message:'35000'});
 assert.equal(b.type,'proposal');assert.equal(b.proposal.amount,'35000');
 assert.equal(b.proposal.date,today());assert.equal(ledger.snapshot().entries.length,0);
 assert.equal(bot.history(id).length,4);ledger.db.close();
});
test('reports use posted journals and support period followup',async()=>{
 const {ledger,bot}=setup();let d=ledger.draft({date:today(),kind:'sale',amount:'35000'});ledger.post(d);
 const id=bot.start();const a=await bot.chat({conversationId:id,message:'Aaj ki sale report dikhao'});
 assert.equal(a.type,'report');assert.equal(a.totals.sales,3500000);
 const b=await bot.chat({conversationId:id,message:'last month'});assert.equal(b.type,'report');assert.equal(b.totals.sales,0);ledger.db.close();
});
test('bill stays linked across clarification',async()=>{
 const {ledger,bot}=setup(),id=bot.start();
 const doc=Number(ledger.db.prepare('INSERT INTO documents(name,mime,content,extracted) VALUES(?,?,?,?)').run('bill.png','image/png',Buffer.from('sample'),'TOTAL: 5000').lastInsertRowid);
 const a=await bot.chat({conversationId:id,message:'',documentId:doc});assert.equal(a.type,'ask');
 const b=await bot.chat({conversationId:id,message:'Aaj ka expense'});assert.equal(b.type,'proposal');assert.equal(b.documentId,doc);assert.equal(b.proposal.amount,'5000');ledger.db.close();
});
