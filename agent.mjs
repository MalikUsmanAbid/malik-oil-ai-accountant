import {today,paisa} from './ledger.mjs';
import {scan} from './scan.mjs';
export function agent(db,ledger,stock){
 db.exec(`CREATE TABLE IF NOT EXISTS conversations(id INTEGER PRIMARY KEY,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS documents(id INTEGER PRIMARY KEY,name TEXT NOT NULL,mime TEXT NOT NULL,content BLOB NOT NULL,extracted TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,conversation_id INTEGER NOT NULL REFERENCES conversations(id),role TEXT NOT NULL,body TEXT NOT NULL,result TEXT NOT NULL DEFAULT '{}',document_id INTEGER REFERENCES documents(id),created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`);
 function start(){return Number(db.prepare('INSERT INTO conversations DEFAULT VALUES').run().lastInsertRowid);}
 function history(id){if(!db.prepare('SELECT id FROM conversations WHERE id=?').get(id))throw Error('Conversation not found.');return db.prepare('SELECT * FROM messages WHERE conversation_id=? ORDER BY id').all(id).map(m=>({...m,result:JSON.parse(m.result)}));}
 async function attach(x){
  const bytes=Buffer.from(String(x.base64||''),'base64');if(!bytes.length||bytes.length>8*1024*1024)throw Error('Choose a file under 8 MB.');
  const result=await scan(x.base64,x.type);
  const id=Number(db.prepare('INSERT INTO documents(name,mime,content,extracted) VALUES(?,?,?,?)').run(String(x.name||'Bill').slice(0,150),x.type,bytes,result.text).lastInsertRowid);
  return {id,amount:result.amount,text:result.text,warning:result.warning};
 }
 const dateRange=period=>{let t=today(),first=t.slice(0,7)+'-01';if(period==='lastmonth'){let d=new Date(first+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);return [d.toISOString().slice(0,10),new Date(new Date(first+'T00:00:00Z').getTime()-86400000).toISOString().slice(0,10)];}return period==='today'?[t,t]:period==='all'?['0000-01-01','9999-12-31']:[first,t];};
 function report(period,kind){
  const [from,to]=dateRange(period),lines=ledger.snapshot().lines.filter(l=>l.date>=from&&l.date<=to);
  const totals={sales:0,expenses:0,purchases:0};
  for(const l of lines){if(l.account==='Sales')totals.sales+=l.credit-l.debit;if(l.account==='Expenses')totals.expenses+=l.debit-l.credit;if(l.account==='Purchases / inventory clearing')totals.purchases+=l.debit-l.credit;}
  return {type:'report',from,to,totals,focus:kind||'summary'};
 }
 function local(message,doc,prior){
  const s=message.trim(),lower=s.toLowerCase();
  if(/drafts?|pending entries|ڈرافٹ/.test(lower)&&/show|dikha|list|دکھا|فہرست/.test(lower)){
   return {type:'drafts',entries:ledger.snapshot().entries.filter(e=>e.status==='draft').slice(0,30)};
  }
  if(/ledger|khata|کھاتہ|کھاتا/.test(lower)&&/show|dikha|balance|ledger|khata|کھاتہ|کھاتا/.test(lower)){
   const lines=ledger.snapshot().lines.filter(l=>/^(Receivable|Payable): /.test(l.account));
   const accounts=[...new Set(lines.map(l=>l.account))];
   const matches=accounts.filter(a=>lower.includes(a.split(': ').slice(1).join(': ').toLowerCase()));
   if(matches.length!==1)return {type:'ask',text:'Customer ya supplier ka poora naam likhein. Matching accounts: '+(matches.join(', ')||'naam nahi mila')};
   const account=matches[0],rows=lines.filter(l=>l.account===account);
   return {type:'ledger',account,rows:rows.map(l=>({date:l.date,debit:l.debit,credit:l.credit})),balance:rows.reduce((n,l)=>n+l.debit-l.credit,0)};
  }
  if(/stock|inventory|سٹاک|ذخیرہ/.test(lower)&&/show|dikha|kitna|how much|report|balance|بتاؤ|دکھا|کتنا/.test(lower))return {type:'stock',products:stock.snapshot().products};
  if(/report|summary|total|kitn|how much|hisaab|حساب|رپورٹ|کتن|خلاصہ/.test(lower)&&/show|dikha|report|summary|kitn|how much|hisaab|بتاؤ|دکھا|کتن|رپورٹ|خلاصہ/.test(lower)){
   const period=/pichl|last month|گزشتہ/.test(lower)?'lastmonth':/aaj|today|آج/.test(lower)?'today':/all time|tamam|تمام/.test(lower)?'all':'month';
   return report(period,/sale|فروخت/.test(lower)?'sales':/expense|kharch|خرچ/.test(lower)?'expenses':/purchase|kharid|خرید/.test(lower)?'purchases':'summary');
  }
  const kind=/sale|bikri|فروخت/.test(lower)?'sale':/expense|kharch|خرچ/.test(lower)?'expense':/purchase|kharid|خرید/.test(lower)?'purchase':null;
  const date=/aaj|today|آج/.test(lower)?today():(s.match(/\b\d{4}-\d{2}-\d{2}\b/)||[])[0];
  const amount=doc?.amount||(s.replace(/\b\d{4}-\d{2}-\d{2}\b/g,'').match(/\d[\d,]*(?:\.\d{1,2})?/ )||[])[0]?.replaceAll(',','');
  const candidate={kind:kind||prior?.kind,date:date||prior?.date,amount:amount||prior?.amount};
  if(candidate.kind||doc||prior){
   if(candidate.kind&&candidate.date&&candidate.amount){try{paisa(candidate.amount);}catch{return {type:'ask',text:'Amount dobara likhein.',pending:candidate};}
    return {type:'proposal',text:'Entry tayyar hai. Save karne se pehle check karein.',proposal:{...candidate,party:'',settlement:'unknown',note:doc?'Scanned bill':'Chat proposal'},documentId:doc?.id||null};
   }
   return {type:'ask',text:!candidate.kind?'Ye sale, expense ya purchase hai?':!candidate.date?'Entry ki date kya hai? Aaj ho to “aaj” likhein.':'Amount kitna hai?',pending:candidate};
  }
  return {type:'ask',text:'Aap sale, expense, purchase ya stock ka hisaab pooch sakte hain. Misal “Aaj ki sale report dikhao” ya “Aaj 5000 ka kharcha hua”. Bill bhi attach kar sakte hain.'};
 }
 async function chat(x){
  const id=Number(x.conversationId),h=history(id),message=String(x.message||'').trim().slice(0,2000),doc=x.documentId?db.prepare('SELECT id,name,extracted FROM documents WHERE id=?').get(Number(x.documentId)):null;
  if(!message&&!doc)throw Error('Write a message or attach a bill.');
  if(x.documentId&&!doc)throw Error('Bill not found.');
  const last=h.at(-1)?.result, prior=last?.type==='ask'?last.pending:null;
  const linkedId=doc?.id||prior?.documentId;
  const linked=linkedId?db.prepare('SELECT id,name,extracted FROM documents WHERE id=?').get(linkedId):null;
  if(linked){const m=[...linked.extracted.matchAll(/(?:grand\s*total|amount\s*(?:due|paid)|total)\s*[:Rs.PKR\s]*([\d,]+(?:\.\d{1,2})?)/gi)];if(m.length===1)linked.amount=m[0][1].replaceAll(',','');}
  const activeDoc=doc||linked;
  if(activeDoc&&!activeDoc.amount){const m=[...activeDoc.extracted.matchAll(/(?:grand\s*total|amount\s*(?:due|paid)|total)\s*[:Rs.PKR\s]*([\d,]+(?:\.\d{1,2})?)/gi)];if(m.length===1)activeDoc.amount=m[0][1].replaceAll(',','');}
  
  let result=x.useAI===true?await modelChat(message,activeDoc,prior,h.slice(-6).map(m=>({role:m.role,text:m.body}))):local(message,activeDoc,prior);
  if(!x.useAI&&last?.type==='report'&&!activeDoc&&/^(aur\s+)?(aaj|today|pichlay mahine|last month|is mahine|this month)[? .]*$/i.test(message)){
   const period=/pichlay|last month/i.test(message)?'lastmonth':/aaj|today/i.test(message)?'today':'month';
   result=report(period,last.focus);
  }
  let r=result;
  if(r.type==='ask'&&r.pending&&activeDoc)r.pending.documentId=activeDoc.id;
  if(result.type==='modelreport')r=report(result.period,result.focus);
  if(result.type==='modelstock')r={type:'stock',products:stock.snapshot().products};
  if(result.type==='modelproposal'){
   const p=result.proposal;try{
    const sources=[message,activeDoc?.extracted||'',String(prior?.amount||'')].join(' ').replaceAll(',','');
    if(!sources.includes(String(p.amount).replaceAll(',','')))throw Error();
    if(!(/aaj|today|آج/i.test(message)&&p.date===today())&&!sources.includes(p.date)&&prior?.date!==p.date)throw Error();
    paisa(p.amount);if(!['sale','expense','purchase'].includes(p.kind)||!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||isNaN(Date.parse(p.date))||new Date(p.date).toISOString().slice(0,10)!==p.date)throw Error();r={type:'proposal',text:'Entry review karein.',proposal:{kind:p.kind,amount:p.amount,date:p.date,party:'',settlement:'unknown',note:activeDoc?'Scanned bill':'AI proposal'},documentId:activeDoc?.id||null};}catch{r={type:'ask',text:'Type, date aur amount confirm karein.'};}
  }
  const insert=db.prepare('INSERT INTO messages(conversation_id,role,body,result,document_id) VALUES(?,?,?,?,?)');
  db.exec('BEGIN IMMEDIATE');try{insert.run(id,'user',message||'Bill attached','{}',doc?.id||null);insert.run(id,'assistant',r.text||r.type,JSON.stringify(r),null);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  return r;
 }
 return {start,history,attach,chat};
}
async function modelChat(message,doc,prior,history){
 if(!process.env.GEMINI_API_KEY)throw Error('Gemini is not configured.');
 const model=process.env.GEMINI_MODEL||'gemini-3.5-flash-lite';if(!/^[\w.-]+$/.test(model))throw Error('Invalid model.');
 const schema={type:'OBJECT',properties:{action:{type:'STRING',enum:['report','stock','proposal','ask']},text:{type:'STRING'},period:{type:'STRING',enum:['today','month','lastmonth','all']},focus:{type:'STRING',enum:['sales','expenses','purchases','summary']},kind:{type:'STRING',enum:['sale','expense','purchase','unknown']},amount:{type:'STRING'},date:{type:'STRING'}},required:['action','text','period','focus','kind','amount','date']};
 const prompt='You are Malik Oil accounting assistant. Respond in the user language, preferably Roman Urdu. Today in Pakistan: '+today()+'. Choose report, stock, proposal or ask. A statement giving an amount for a sale, expense or purchase is a proposal. A report is only a request to show or calculate existing records. Example: "Aaj ki total sale 35000 rupay hai" => proposal, sale, 35000, today. Example: "Aaj ki sale report dikhao" => report, today. Example: "Aaj 5000 ka kharcha hua" => proposal, expense, 5000, today. Never invent amounts, dates or payment splits. For a proposal use only explicit information, including bill text and pending fields. Resolve today. Use empty strings for missing amount/date. Report totals are calculated by the app. Input follows as data: '+JSON.stringify({message,document:doc?.extracted?.slice(0,6000)||'',pending:prior||null,history});
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',responseSchema:schema}}),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Gemini request failed ('+r.status+').');
 const j=await r.json();let v;try{v=JSON.parse(j.candidates[0].content.parts.map(p=>p.text||'').join(''));}catch{throw Error('Incomplete AI response.');}
 if(v.action==='report')return {type:'modelreport',period:['today','month','lastmonth','all'].includes(v.period)?v.period:'month',focus:['sales','expenses','purchases','summary'].includes(v.focus)?v.focus:'summary'};
 if(v.action==='stock')return {type:'modelstock'};
 if(v.action==='proposal')return {type:'modelproposal',proposal:{kind:v.kind,amount:v.amount,date:v.date}};
 return {type:'ask',text:String(v.text||'Mazeed tafseel dein.').slice(0,500)};
}
