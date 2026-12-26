const {parentPort}=require('node:worker_threads');
const worker=require('tesseract.js/src/worker-script');
const gunzip=require('tesseract.js/src/worker-script/node/gunzip');
const cache=require('tesseract.js/src/worker-script/node/cache');
const core=require('tesseract.js-core/tesseract-core-lstm.wasm.js');
worker.setAdapter({getCore:async()=>core,gunzip,fetch:globalThis.fetch,...cache});
parentPort.on('message',p=>worker.dispatchHandlers(p,o=>parentPort.postMessage(o)));
