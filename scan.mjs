import {createWorker} from 'tesseract.js';
import {PDFParse} from 'pdf-parse';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
const langPath=dirname(fileURLToPath(import.meta.resolve('@tesseract.js-data/eng/4.0.0/eng.traineddata.gz')));
export async function scan(base64,type){
 const bytes=Buffer.from(base64,'base64');if(!bytes.length||bytes.length>8*1024*1024)throw Error('Bill must be under 8 MB.');
 let text='';
 if(type==='application/pdf'){
  const pdf=new PDFParse({data:bytes});try{text=(await pdf.getText()).text;}finally{await pdf.destroy();}
  if(!text.trim())throw Error('Scanned PDF: please upload a photo of each page.');
 }else if(['image/png','image/jpeg','image/webp'].includes(type)){
  const worker=await createWorker('eng',1,{langPath,cacheMethod:'none',workerPath:fileURLToPath(new URL('./ocr-worker.cjs',import.meta.url))});try{text=(await worker.recognize(bytes)).data.text;}finally{await worker.terminate();}
 }else throw Error('Use a PNG, JPEG, WebP or PDF.');
 const matches=[...text.matchAll(/(?:grand\s*total|amount\s*(?:due|paid)|total)\s*[:Rs.PKR\s]*([\d,]+(?:\.\d{1,2})?)/gi)];
 return {text:text.slice(0,12000),amount:matches.length===1?matches[0][1].replaceAll(',',''):'',warning:'Check all fields against the original bill.'};
}
