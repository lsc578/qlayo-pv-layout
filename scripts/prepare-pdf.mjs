import { cp, mkdir } from 'node:fs/promises';
await mkdir('public/pdfjs',{recursive:true});
// Keep the copy idempotent: never overwrite existing assets, so repeated `npm run dev`
// does not trigger bulk-delete guards in sandboxed environments.
for(const name of ['cmaps','standard_fonts','wasm']) await cp(`node_modules/pdfjs-dist/${name}`,`public/pdfjs/${name}`,{recursive:true,force:false});
