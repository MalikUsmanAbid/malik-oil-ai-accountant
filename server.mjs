import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { openLedger, today } from './ledger.mjs';
import { inventory } from './inventory.mjs';
import { interpretAI } from './ai.mjs';
import { agent } from './agent.mjs';
if(existsSync('data/gemini.env')) process.loadEnvFile('data/gemini.env');
const ledger=openLedger();
const stock=inventory(ledger.db);
const accountant=agent(ledger.db,ledger,stock);
ledger.db.exec('CREATE TABLE IF NOT EXISTS draft_documents(draft_id INTEGER NOT NULL REFERENCES drafts(id),document_id INTEGER NOT NULL REFERENCES documents(id),PRIMARY KEY(draft_id,document_id))');
const files={'/':['public/index.html','text/html'],'/app.js':['public/app.js','text/javascript'],'/style.css':['public/style.css','text/css']};
function interpret(message) {
 const s=String(message||'').trim();
 let kind=/sale|sales|bikri|فروخت/i.test(s)?'sale':/expense|kharch|خرچ/i.test(s)?'expense':/purchase|kharid|خرید/i.test(s)?'purchase':null;
 const match=s.match(/\d[\d,]*(?:\.\d{1,2})?/);
 if(!kind||!match || !/aaj|today|آج/i.test(s)) return {question:'Aaj ki sale, expense ya purchase aur amount likhein. Misal: Aaj ki total sale 35000 rupay hai.'};
 return {proposal:{kind,amount:match[0].replaceAll(',',''),date:today(),note:'Text proposal — review required',party:'',settlement:'unknown'}};
}
createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj));};
 try {
  if(req.method==='GET' && files[path]) {const [f,t]=files[path];res.writeHead(200,{'Content-Type':t+'; charset=utf-8'});return res.end(readFileSync(f));}
  if(req.method==='GET'&&/^\/api\/document\/\d+$/.test(path)){
   const d=ledger.db.prepare('SELECT mime,content FROM documents WHERE id=?').get(Number(path.split('/').pop()));
   if(!d)return send(404,{error:'Document not found.'});
   res.writeHead(200,{'Content-Type':d.mime,'Content-Disposition':'attachment; filename="bill"'});return res.end(Buffer.from(d.content));
  }
  if(req.method==='GET'&&path==='/api/state') return send(200,{...ledger.snapshot(),stock:stock.snapshot(),aiConfigured:!!process.env.GEMINI_API_KEY});
  if(req.method==='POST'&&path.startsWith('/api/')) {
   let body='';for await(const c of req){body+=c;if(body.length>12000000)throw Error('Request too large.');}
   const x=JSON.parse(body||'{}');
   if(path==='/api/chat/start') return send(200,{id:accountant.start()});
   if(path==='/api/chat/history') return send(200,{messages:accountant.history(Number(x.id))});
   if(path==='/api/chat/attach') return send(200,await accountant.attach(x));
   if(path==='/api/chat/message') return send(200,await accountant.chat(x));
   if(path==='/api/product') return send(200,{id:stock.product(x)});
   if(path==='/api/stock') return send(200,{id:stock.movement(x)});
   if(path==='/api/scan') {const {scan}=await import('./scan.mjs');return send(200,await scan(x.base64,x.type));}
   if(path==='/api/ai') return send(200,await interpretAI(x.message,x.consent===true));
   if(path==='/api/draft') {
    if(x.documentId&&!ledger.db.prepare('SELECT id FROM documents WHERE id=?').get(Number(x.documentId)))throw Error('Bill not found.');
    const id=ledger.draft(x);
    if(x.documentId)ledger.db.prepare('INSERT INTO draft_documents(draft_id,document_id) VALUES(?,?)').run(id,Number(x.documentId));
    return send(200,{id});
   }
   if(path==='/api/post') return send(200,{journal:ledger.post(Number(x.id))});
   if(path==='/api/reverse') return send(200,{journal:ledger.reverse(Number(x.id),x.reason)});
   if(path==='/api/interpret') return send(200,interpret(x.message));
  }
  send(404,{error:'Not found'});
 } catch(e){send(400,{error:e.message});}
}).listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('Malik Oil local pilot: http://127.0.0.1:'+ (process.env.PORT||3000)));
