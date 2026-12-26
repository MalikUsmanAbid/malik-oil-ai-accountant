const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'PKR '+(n/100).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2});
const names={sale:'Daily sales',expense:'Expense',purchase:'Purchase',receipt:'Customer receipt',payment:'Supplier payment'};
let state, page='overview';
async function api(path,data){const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});const j=await r.json();if(!r.ok)throw Error(j.error);return j;}
function notice(s){$('#notice').textContent=s;}
function go(p){page=p;document.querySelectorAll('.page').forEach(e=>e.hidden=e.id!==p);document.querySelectorAll('.nav').forEach(e=>e.classList.toggle('active',e.dataset.page===p));$('#heading').textContent={overview:'Overview',entries:'Transactions',reports:'Reports',assistant:'Entry assistant',accounts:'Account balances'}[p];}
document.querySelectorAll('[data-page],[data-go]').forEach(b=>b.onclick=()=>{notice('');go(b.dataset.page||b.dataset.go);});
function totals(from,to){let t={sales:0,expenses:0,purchases:0};for(const l of state.lines){if(l.date<from||l.date>to)continue;if(l.account==='Sales')t.sales+=l.credit-l.debit;if(l.account==='Expenses')t.expenses+=l.debit-l.credit;if(l.account==='Purchases / inventory clearing')t.purchases+=l.debit-l.credit;}return t;}
function table(rows,actions=false){
 if(!rows.length)return '<div class="empty"><b>No transactions yet</b>Use New entry to prepare your first record.</div>';
 return '<div class="tablewrap"><table><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Status</th>'+(actions?'<th>Review</th>':'')+'</tr></thead><tbody>'+rows.map(d=>'<tr><td>'+esc(d.date)+'</td><td>'+esc(names[d.kind])+'</td><td>'+money(d.amount)+'</td><td><span class="pill '+d.status+'">'+d.status+'</span></td>'+(actions?'<td>'+(d.status==='draft'?'<button class="mini" data-post="'+d.id+'">Review & post</button>':d.status==='posted'?'<button class="mini" data-reverse="'+d.id+'">Reverse</button>':'')+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';
}
function render(){
 const t=totals(state.today.slice(0,7)+'-01',state.today);
 $('#metrics').innerHTML=[['Sales this month',t.sales],['Expenses this month',t.expenses],['Purchases this month',t.purchases]].map(([l,n])=>'<div class="metric"><div class="label">'+l+'</div><strong>'+money(n)+'</strong><small>Posted records · month to date</small></div>').join('');
 $('#recent').innerHTML=table(state.entries.slice(0,5));
 const f=$('#filter').value;$('#all').innerHTML=table(state.entries.filter(d=>f==='all'||d.status===f),true);
 let balances=new Map();for(const l of state.lines)balances.set(l.account,(balances.get(l.account)||0)+l.debit-l.credit);
 $('#balances').innerHTML=balances.size?'<div class="tablewrap"><table><tr><th>Account</th><th>Balance</th></tr>'+[...balances].map(([a,n])=>'<tr><td>'+esc(a)+'</td><td>'+money(Math.abs(n))+' '+(n<0?'Cr':n>0?'Dr':'')+'</td></tr>').join('')+'</table></div>':'<p class="muted">No posted journals yet.</p>';
 $('#events').innerHTML=state.events.length?state.events.map(e=>'<p class="muted">'+esc(e.at)+' · '+esc(e.action)+' #'+e.ref+' '+esc(e.detail)+'</p>').join(''):'<p class="muted">No activity yet.</p>';
 report();
}
function report(){if(!state)return;const t=totals($('#from').value,$('#to').value);$('#report').innerHTML='<div class="metrics">'+Object.entries(t).map(([k,v])=>'<div class="metric"><div class="label">'+esc(k)+'</div><strong>'+money(v)+'</strong></div>').join('')+'</div>';}
async function refresh(){state=await api('state');if(!$('#from').value){$('#from').value=state.today.slice(0,7)+'-01';$('#to').value=state.today;}render();}
const modal=$('#modal'), form=$('#entryForm');
function open(proposal={}){modal.dataset.documentId=proposal.documentId||'';form.reset();form.elements.date.value=state.today;for(const [k,v] of Object.entries(proposal))if(form.elements[k])form.elements[k].value=v;modal.showModal();}
$('#new').onclick=()=>open();$('#close').onclick=()=>modal.close();
form.onsubmit=async e=>{e.preventDefault();try{const data=Object.fromEntries(new FormData(form));if(modal.dataset.documentId)data.documentId=Number(modal.dataset.documentId);await api('draft',data);modal.close();await refresh();go('entries');notice('Draft saved. Review it before posting.');}catch(err){alert(err.message);}};
$('#all').onclick=async e=>{const p=e.target.dataset.post,r=e.target.dataset.reverse;try{
 if(p){const d=state.entries.find(x=>x.id===Number(p));if(!confirm('Post this entry?\n'+names[d.kind]+' · '+d.date+'\n'+money(d.amount)+'\nSettlement: '+d.settlement+'\nParty: '+(d.party||'Not provided')+'\nNotes: '+d.note))return;await api('post',{id:p});notice('Entry posted.');}
 if(r){const reason=prompt('Reason for reversing this entry?');if(!reason)return;if(!confirm('Confirm reversal? The original record will be retained.'))return;await api('reverse',{id:r,reason});notice('Reversal recorded.');}
 await refresh();
 }catch(err){notice(err.message);}};
$('#filter').onchange=render;
$('#chat').onsubmit=async e=>{e.preventDefault();try{const r=await api('interpret',{message:$('#message').value});if(r.proposal){$('#reply').textContent='Proposal prepared. Check the date, amount and type.';open(r.proposal);}else $('#reply').textContent=r.question;}catch(err){$('#reply').textContent=err.message;}};
$('#from').onchange=$('#to').onchange=report;
$('#export').onclick=()=>{const a=$('#from').value,b=$('#to').value;if(!a||!b||a>b){notice('Choose a valid date range.');return;}const t=totals(a,b);const csv='From,To,Category,PKR\n'+Object.entries(t).map(([k,v])=>[a,b,k,(v/100).toFixed(2)].join(',')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const link=document.createElement('a');link.href=url;link.download='malik-oil-summary.csv';link.click();URL.revokeObjectURL(url);};
refresh().catch(e=>notice(e.message));

const originalGo=go;
go=function(p){originalGo(p);if(p==='workchat')$('#heading').textContent='AI accountant';if(p==='stock'||p==='scan')$('#heading').textContent=p==='stock'?'Stock & production':'Bill scanning';};
function stockRender(){
 const s=state.stock;if(!s)return;
 $('#workGemini').disabled=!state.aiConfigured;if(!state.aiConfigured)$('#workGemini').checked=false;
 $('#useAI').disabled=!state.aiConfigured;if(!state.aiConfigured)$('#useAI').checked=false;
 $('#stockTable').innerHTML=s.products.length?'<div class="tablewrap"><table><tr><th>Product</th><th>Category</th><th>Quantity</th></tr>'+s.products.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.category)+'</td><td>'+(p.quantity/1000).toLocaleString('en-PK')+' '+esc(p.unit)+'</td></tr>').join('')+'</table></div>':'<p class="muted">Add products to begin tracking measured stock.</p>';
 $('#batchTable').innerHTML=s.batches.length?s.batches.map(b=>'<p class="muted"><b>'+esc(b.date)+' · '+esc(b.kind)+'</b> '+esc(b.note)+'<br>'+s.moves.filter(m=>m.batch_id===b.id).map(m=>esc(m.name)+' '+(m.qty>0?'+':'')+(m.qty/1000)+' '+esc(m.unit)).join(' · ')+'</p>').join('<hr>'):'<p class="muted">No stock movements yet.</p>';
 document.querySelectorAll('.move select.product').forEach(el=>{let v=el.value;el.innerHTML=productOptions();if(v)el.value=v;});
}
function productOptions(){return '<option value="">Choose product</option>'+state.stock.products.map(p=>'<option value="'+p.id+'">'+esc(p.name)+' ('+esc(p.unit)+')</option>').join('');}
function addMove(){
 const row=document.createElement('div');row.className='move';
 row.innerHTML='<label>Product<select class="product" required>'+productOptions()+'</select></label><label>Direction<select class="direction"><option value="in">In / output</option><option value="out">Out / input</option></select></label><label>Quantity<input class="qty" inputmode="decimal" required></label><button type="button" class="mini">Remove</button>';
 row.querySelector('button').onclick=()=>row.remove();$('#moveRows').append(row);
}
$('#productForm').onsubmit=async e=>{e.preventDefault();try{await api('product',Object.fromEntries(new FormData(e.target)));e.target.reset();await refresh();stockRender();notice('Product added.');}catch(err){notice(err.message);}};
$('#addMove').onclick=addMove;
$('#stockForm').elements.kind.onchange=()=>{let k=$('#stockForm').elements.kind.value;document.querySelectorAll('.move .direction').forEach(e=>e.value=k==='out'?'out':'in');};
$('#stockForm').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));f.moves=[...document.querySelectorAll('.move')].map(r=>({product:r.querySelector('.product').value,direction:r.querySelector('.direction').value,qty:r.querySelector('.qty').value}));if(!f.moves.length)return;
 if(!confirm('Record '+f.kind+' on '+f.date+'?\n'+f.moves.map(m=>state.stock.products.find(p=>p.id===Number(m.product))?.name+' '+m.direction+' '+m.qty).join('\n')))return;
 try{await api('stock',f);$('#moveRows').replaceChildren();addMove();e.target.elements.note.value='';await refresh();stockRender();notice('Stock movement recorded.');}catch(err){notice(err.message);}
};
const oldRender=render;
render=function(){oldRender();stockRender();};
refresh().then(()=>{if(!$('#moveRows').children.length)addMove();$('#stockForm').elements.date.value=state.today;}).catch(e=>notice(e.message));
let previewURL;
$('#billFile').onchange=()=>{$('#billText').value='';$('#billText').dataset.amount='';$('#scanStatus').textContent='';if(previewURL)URL.revokeObjectURL(previewURL);$('#billPreview').replaceChildren();let f=$('#billFile').files[0];if(f&&f.type.startsWith('image/')){previewURL=URL.createObjectURL(f);let img=document.createElement('img');img.src=previewURL;img.alt='Bill preview';$('#billPreview').append(img);}};
$('#readBill').onclick=async()=>{
 const f=$('#billFile').files[0];if(!f||f.size>8*1024*1024){$('#scanStatus').textContent='Choose a file under 8 MB.';return;}
 $('#scanStatus').textContent='Reading locally…';$('#readBill').disabled=true;
 try{const base64=await new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(f);});
 const x=await api('scan',{base64,type:f.type});$('#billText').value=x.text;$('#billText').dataset.amount=x.amount;$('#scanStatus').textContent=x.warning+(x.amount?' Possible total: PKR '+x.amount:' Enter the total manually.');
 }catch(e){$('#scanStatus').textContent=e.message;}finally{$('#readBill').disabled=false;}
};
$('#billDraft').onclick=()=>open({kind:'expense',amount:$('#billText').dataset.amount||'',note:$('#billText').value.slice(0,500),settlement:'unknown'});
$('#chat').onsubmit=async e=>{e.preventDefault();try{const ai=$('#useAI').checked;const r=await api(ai?'ai':'interpret',{message:$('#message').value,consent:ai});if(r.proposal){$('#reply').textContent='Check the proposed fields before saving.';open(r.proposal);}else $('#reply').textContent=r.question;}catch(err){$('#reply').textContent=err.message;}};
$('#voice').onclick=()=>{
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!R){$('#reply').textContent='This browser does not support local voice input. Type your entry instead.';return;}
 const r=new R();if(!('processLocally' in r)){ $('#reply').textContent='On-device recognition is unavailable in this browser. Type your entry instead.';return;}
 r.processLocally=true;r.lang=$('#voiceLang').value;r.interimResults=false;
 r.onresult=e=>{$('#message').value=e.results[0][0].transcript;$('#reply').textContent='Review the transcript before preparing a proposal.';};
 r.onerror=e=>{$('#reply').textContent='Local voice unavailable ('+e.error+'). Check whether the language pack is installed.';};
 r.onend=()=>{$('#voice').disabled=false;};
 try{$('#voice').disabled=true;r.start();$('#reply').textContent='Listening locally…';}catch(e){$('#voice').disabled=false;$('#reply').textContent=e.message;}
};

let conversationId=null,chatReady=null;
const chatBox=$('#conversation'),workForm=$('#workForm');
function bubble(role,text,result){
 const el=document.createElement('div');el.className='bubble '+role;
 const title=document.createElement('b');title.textContent=role==='user'?'YOU':'MALIK OIL ACCOUNTANT';el.append(title);
 const body=document.createElement('div');body.textContent=text||'';el.append(body);
 if(result?.type==='report'){
  const t=result.totals;body.textContent=(result.text||'Posted records ka hisaab')+'\n'+result.from+' to '+result.to+'\nSales: '+money(t.sales)+'\nExpenses: '+money(t.expenses)+'\nPurchases: '+money(t.purchases)+'\nProfit calculation incomplete hai.';
 }
 if(result?.type==='stock')body.textContent='Measured stock\n'+(result.products.length?result.products.map(p=>p.name+': '+p.quantity/1000+' '+p.unit).join('\n'):'Abhi products record nahi hue.');
 if(result?.type==='ledger')body.textContent=result.account+'\n'+result.rows.map(r=>r.date+' · '+(r.debit?'Dr '+money(r.debit):'Cr '+money(r.credit))).join('\n')+'\nBalance: '+money(Math.abs(result.balance))+' '+(result.balance<0?'Cr':'Dr');
 if(result?.type==='drafts'){
  body.textContent=result.entries.length?result.entries.map(d=>names[d.kind]+' · '+d.date+' · '+money(d.amount)).join('\n'):'Koi pending draft nahi hai.';
  const b=document.createElement('button');b.className='mini';b.textContent='Open transactions';b.onclick=()=>go('entries');el.append(b);
 }
 if(result?.type==='proposal'){
  const p=result.proposal;body.textContent='Draft proposal\n'+names[p.kind]+' · '+p.date+' · PKR '+p.amount+'\nSettlement: not provided';
  const b=document.createElement('button');b.className='mini';b.textContent='Review draft';b.onclick=()=>open({...p,documentId:result.documentId});el.append(b);
  if(result.documentId){const a=document.createElement('a');a.href='/api/document/'+result.documentId;a.textContent=' Download source bill';el.append(a);}
 }
 if(role==='assistant'){
  const b=document.createElement('button');b.className='mini';b.textContent='Read aloud';b.onclick=()=>{
   if(!window.speechSynthesis)return;
   const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^ur/i.test(v.lang))||speechSynthesis.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));
   if(!voice){$('#workStatus').textContent='No local reading voice is available.';return;}
   speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(body.textContent);u.voice=voice;speechSynthesis.speak(u);
  };el.append(b);
 }
 chatBox.append(el);chatBox.scrollTop=chatBox.scrollHeight;
}
async function initChat(fresh=false){
 chatBox.replaceChildren();
 const stored=fresh?null:localStorage.getItem('malikConversation');
 if(stored){try{const h=await api('chat/history',{id:Number(stored)});conversationId=Number(stored);for(const m of h.messages)bubble(m.role,m.body,m.role==='assistant'?m.result:null);return;}catch{}}
 const r=await api('chat/start',{});conversationId=r.id;localStorage.setItem('malikConversation',String(r.id));
 bubble('assistant','Assalam o alaikum! Aap hisaab pooch sakte hain ya bill attach karke entry tayyar karwa sakte hain.');
}
chatReady=initChat().catch(e=>{$('#workStatus').textContent=e.message;});
$('#newChat').onclick=async()=>{try{await initChat(true);$('#workStatus').textContent='';}catch(e){$('#workStatus').textContent=e.message;}};
$('#workFile').onchange=()=>{$('#fileName').textContent=$('#workFile').files[0]?.name||'';};
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{$('#workMessage').value=b.dataset.prompt;$('#workMessage').focus();});
workForm.onsubmit=async e=>{
 e.preventDefault();await chatReady;
 const message=$('#workMessage').value.trim(),file=$('#workFile').files[0];if(!message&&!file)return;
 if(file&&file.size>8*1024*1024){$('#workStatus').textContent='Choose a bill under 8 MB.';return;}
 $('#sendWork').disabled=true;$('#workStatus').textContent=file?'Reading bill locally…':'Preparing response…';
 try{
  let documentId;
  if(file){const base64=await new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(file);});const d=await api('chat/attach',{base64,type:file.type,name:file.name});documentId=d.id;}
  const r=await api('chat/message',{conversationId,message,documentId,useAI:$('#workGemini').checked});
  bubble('user',message+(file?'\nAttached: '+file.name:''));bubble('assistant',r.text||r.type,r);
  workForm.reset();$('#fileName').textContent='';$('#workStatus').textContent='';
 }catch(err){$('#workStatus').textContent=err.message;}finally{$('#sendWork').disabled=false;}
};
$('#workVoice').onclick=()=>{
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){$('#workStatus').textContent='Local voice is unavailable. Type your message instead.';return;}
 const r=new R();if(!('processLocally' in r)){$('#workStatus').textContent='On-device recognition is unavailable in this browser.';return;}
 r.processLocally=true;r.lang='ur-PK';r.onresult=e=>{$('#workMessage').value=e.results[0][0].transcript;$('#workStatus').textContent='Transcript review karein.';};
 r.onerror=e=>{$('#workStatus').textContent='Voice unavailable: '+e.error;};try{r.start();$('#workStatus').textContent='Listening locally…';}catch(e){$('#workStatus').textContent=e.message;}
};
