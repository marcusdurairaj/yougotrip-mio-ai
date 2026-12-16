import {mkdir,cp,copyFile,access} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const root=process.cwd(), dest=resolve(root,'public/training/vendor'), pdf=resolve(root,'node_modules/pdfjs-dist'), zip=resolve(root,'node_modules/fflate');
await mkdir(dest,{recursive:true});
for(const name of ['pdf.mjs','pdf.worker.mjs'])await copyFile(join(pdf,'build',name),join(dest,name));
for(const dir of ['cmaps','standard_fonts','wasm']){try{await access(join(pdf,dir));}catch{continue;}await cp(join(pdf,dir),join(dest,dir),{recursive:true});}
await copyFile(join(zip,'esm/browser.js'),join(dest,'fflate.mjs'));
await copyFile(join(pdf,'LICENSE'),join(dest,'PDFJS-LICENSE.txt'));await copyFile(join(zip,'LICENSE'),join(dest,'FFLATE-LICENSE.txt'));
console.log('Local PDF and DOCX parser assets prepared. No external CDN is required.');
