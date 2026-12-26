import {paisa,today} from './ledger.mjs';
export async function interpretAI(message,consent){
 if(!consent)throw Error('External processing consent is required.');
 if(!process.env.GEMINI_API_KEY)throw Error('Gemini is not configured. Use local entry mode.');
 const model=process.env.GEMINI_MODEL||'gemini-3.5-flash-lite';
 if(!/^[a-zA-Z0-9._-]+$/.test(model))throw Error('Invalid model name.');
 const schema={type:'OBJECT',properties:{kind:{type:'STRING',enum:['sale','expense','purchase','unknown']},amount:{type:'STRING'},date:{type:'STRING'},question:{type:'STRING'}},required:['kind','amount','date','question']};
 const prompt='Interpret the user message in Urdu, Roman Urdu or English as a proposed accounting entry. Today in Pakistan is '+today()+'. Only use explicitly stated amount and date; today may be resolved. Use empty strings for missing fields. Never infer payment method or split. Ask a short question if unclear. User message follows:\n'+String(message).slice(0,2000);
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',responseSchema:schema}}),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Gemini request failed ('+r.status+'). Check model availability and quota.');
 const j=await r.json();let x;try{x=JSON.parse(j.candidates[0].content.parts.map(p=>p.text||'').join(''));}catch{throw Error('The model returned an incomplete proposal.');}
 if(!['sale','expense','purchase'].includes(x.kind)||!x.amount||!/^\d{4}-\d{2}-\d{2}$/.test(x.date))return {question:String(x.question||'Please provide the type, date and amount.').slice(0,300)};
 paisa(x.amount);
 return {proposal:{kind:x.kind,amount:String(x.amount),date:x.date,party:'',settlement:'unknown',note:'AI proposal — review required'}};
}
