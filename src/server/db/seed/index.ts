/**
 * Seeds the `questions` table from ./questions.ts.
 *
 * Run it with `npm run db:seed`. Picture-round entries point at a file in
 * ./images; the file is read and stored inline as a base64 data URI, so the
 * API can hand the very same string to the app's <img>. Re-running is safe:
 * the table is cleared and re-filled inside one transaction.
 */
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sql} from 'drizzle-orm';
import {db,pool} from '../index';
import {questions} from '../schema';
import {QUESTIONS} from './questions';

const here=dirname(fileURLToPath(import.meta.url));
const imagesDir=resolve(here,'images');

const MIME:Record<string,string>={
 svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',
 webp:'image/webp',gif:'image/gif',avif:'image/avif',bmp:'image/bmp',
};

/** Reads ./images/<file> and returns a `data:<mime>;base64,<data>` string. */
function toDataUri(file:string):string{
 const ext=file.split('.').pop()?.toLowerCase()??'';
 const mime=MIME[ext];
 if(!mime)throw new Error(`Unsupported image type for "${file}".`);
 const bytes=readFileSync(resolve(imagesDir,file));
 return `data:${mime};base64,${bytes.toString('base64')}`;
}

async function main(){
 const rows=QUESTIONS.map((q)=>({
  question:{text:q.t},
  correctAnswer:q.a,
  incorrectAnswers:q.w,
  category:q.c,
  difficulty:q.d,
  explanation:q.e??null,
  image:q.img?toDataUri(q.img):null,
  imageAlt:q.img?(q.alt??null):null,
 }));

 const withImages=rows.filter(r=>r.image).length;
 console.log(`Seeding ${rows.length} questions (${withImages} with an image)...`);

 // Clear then re-insert so the seed stays idempotent.
 await db.transaction(async(tx)=>{
  await tx.delete(questions);
  const chunk=40;
  for(let i=0;i<rows.length;i+=chunk){
   await tx.insert(questions).values(rows.slice(i,i+chunk));
  }
 });

 const [{count}]=await db.select({count:sql<number>`count(*)::int`}).from(questions);
 console.log(`Done. questions table now holds ${count} rows.`);
}

main()
 .then(()=>pool.end())
 .catch((err)=>{
  console.error('[seed] failed:',err instanceof Error?err.message:err);
  void pool.end();
  process.exitCode=1;
 });
