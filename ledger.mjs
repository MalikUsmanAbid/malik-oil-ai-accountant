import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
export const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function paisa(value) {
 const s=String(value).trim().replaceAll(',','');
 if(!/^\d{1,10}(\.\d{1,2})?$/.test(s)) throw Error('Enter a positive amount with up to two decimals.');
 const [a,b='']=s.split('.'); const n=Number(a)*100+Number(b.padEnd(2,'0'));
 if(!Number.isSafeInteger(n)||n<=0) throw Error('Amount must be greater than zero.'); return n;
}
export function openLedger(path='data/malik.sqlite') {
 if(path!==':memory:') mkdirSync(dirname(path),{recursive:true});
 const db=new DatabaseSync(path);
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS drafts(id INTEGER PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT NOT NULL, party TEXT NOT NULL, settlement TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft');
 CREATE TABLE IF NOT EXISTS journals(id INTEGER PRIMARY KEY, draft_id INTEGER NOT NULL REFERENCES drafts(id), date TEXT NOT NULL, reversal_of INTEGER UNIQUE REFERENCES journals(id));
 CREATE TABLE IF NOT EXISTS lines(id INTEGER PRIMARY KEY, journal_id INTEGER NOT NULL REFERENCES journals(id), account TEXT NOT NULL, debit INTEGER NOT NULL, credit INTEGER NOT NULL, CHECK(debit>=0 AND credit>=0 AND ((debit=0) != (credit=0))));
 CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, action TEXT NOT NULL, ref INTEGER NOT NULL, detail TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`);
 const event=(action,ref,detail='')=>db.prepare('INSERT INTO events(action,ref,detail) VALUES(?,?,?)').run(action,ref,detail);
 const validDate=d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
 function draft(x) {
  if(!validDate(x.date)) throw Error('Choose a valid date.');
  if(!['sale','expense','purchase','receipt','payment'].includes(x.kind)) throw Error('Choose a transaction type.');
  const amount=paisa(x.amount), note=String(x.note||'').trim().slice(0,500), party=String(x.party||'').trim().slice(0,150);
  const settlement=x.settlement||'unknown';
  if(!['unknown','cash','bank','credit'].includes(settlement)) throw Error('Choose a valid settlement.');
  if(['receipt','payment'].includes(x.kind) && (!party || !['cash','bank'].includes(settlement))) throw Error('Payments and receipts need a party and cash or bank.');
  if(settlement==='credit' && !party) throw Error('Credit entries need a customer or supplier.');
  const r=db.prepare('INSERT INTO drafts(date,kind,amount,note,party,settlement) VALUES(?,?,?,?,?,?)').run(x.date,x.kind,amount,note,party,settlement);
  const id=Number(r.lastInsertRowid); event('draft',id); return id;
 }
 function atomic(fn) {db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}
 function post(id) {return atomic(()=>{
  const d=db.prepare('SELECT * FROM drafts WHERE id=?').get(id);
  if(!d||d.status!=='draft') throw Error('Draft is unavailable or already posted.');
  const money=d.settlement==='cash'?'Cash':d.settlement==='bank'?'Bank':d.settlement==='credit'?(d.kind==='sale'?'Receivable: ':'Payable: ')+d.party:'Unallocated settlement';
  let debit,credit;
  if(d.kind==='sale'){debit=money;credit='Sales';}
  if(d.kind==='expense'){debit='Expenses';credit=money;}
  if(d.kind==='purchase'){debit='Purchases / inventory clearing';credit=money;}
  if(d.kind==='receipt'){debit=money;credit='Receivable: '+d.party;}
  if(d.kind==='payment'){debit='Payable: '+d.party;credit=money;}
  const j=Number(db.prepare('INSERT INTO journals(draft_id,date) VALUES(?,?)').run(id,d.date).lastInsertRowid);
  const line=db.prepare('INSERT INTO lines(journal_id,account,debit,credit) VALUES(?,?,?,?)');
  line.run(j,debit,d.amount,0);line.run(j,credit,0,d.amount);
  db.prepare("UPDATE drafts SET status='posted' WHERE id=?").run(id);event('posted',id,String(j));return j;
 });}
 function reverse(id,reason) {return atomic(()=>{
  if(!String(reason||'').trim()) throw Error('A correction reason is required.');
  const d=db.prepare('SELECT * FROM drafts WHERE id=?').get(id);
  if(!d||d.status!=='posted') throw Error('Only posted entries can be reversed.');
  const orig=db.prepare('SELECT id FROM journals WHERE draft_id=? AND reversal_of IS NULL').get(id);
  const j=Number(db.prepare('INSERT INTO journals(draft_id,date,reversal_of) VALUES(?,?,?)').run(id,today(),orig.id).lastInsertRowid);
  db.prepare('INSERT INTO lines(journal_id,account,debit,credit) SELECT ?,account,credit,debit FROM lines WHERE journal_id=?').run(j,orig.id);
  db.prepare("UPDATE drafts SET status='reversed' WHERE id=?").run(id);event('reversed',id,String(reason).slice(0,500));return j;
 });}
 function snapshot() {
  const entries=db.prepare('SELECT * FROM drafts ORDER BY date DESC,id DESC').all();
  const journals=db.prepare('SELECT j.*, d.kind FROM journals j JOIN drafts d ON d.id=j.draft_id ORDER BY j.id').all();
  const lines=db.prepare('SELECT l.*,j.date FROM lines l JOIN journals j ON j.id=l.journal_id').all();
  const events=db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 100').all();
  return {entries,journals,lines,events,today:today()};
 }
 return {db,draft,post,reverse,snapshot};
}
