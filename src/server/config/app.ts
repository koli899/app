import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

// Server-side env: load .env for local runs (hosting platforms inject values).
const envFile=resolve(process.cwd(),'.env');
if(existsSync(envFile))process.loadEnvFile(envFile);

const read=(name:string)=>process.env[name]?.trim()??'';
const noTrailingSlash=(value:string)=>value.replace(/\/+$/,'');

/** Vercel exposes bare hosts (e.g. `app-abc.vercel.app`); normalise to a URL. */
function withScheme(value:string){
 if(!value)return '';
 return /^https?:\/\//i.test(value)?noTrailingSlash(value):`https://${noTrailingSlash(value)}`;
}

/**
 * Canonical public URL of this deployment (no trailing slash). Used for links
 * that leave the request context: email buttons and unsubscribe links.
 *
 * Order: APP_BASE_URL -> Vercel's production URL -> Vercel's deployment URL
 * -> local dev server.
 */
export const appBaseUrl=
 withScheme(read('APP_BASE_URL'))
 ||withScheme(read('VERCEL_PROJECT_PRODUCTION_URL'))
 ||withScheme(read('VERCEL_URL'))
 ||`http://localhost:${read('PORT')||'3000'}`;

/** The origin the browser actually used (respects proxy headers on Vercel). */
export function requestOrigin(request:Request){
 const headers=request.headers;
 let url:URL|null=null;
 try{url=new URL(request.url)}catch{/* non-absolute request url */}
 const proto=(headers.get('x-forwarded-proto')??'').split(',')[0].trim()||url?.protocol.replace(':','')||'http';
 const host=(headers.get('x-forwarded-host')??headers.get('host')??'').split(',')[0].trim()||url?.host||'';
 return host?`${proto}://${host}`:appBaseUrl;
}

/** Absolute URL for a path on this deployment. */
export function absoluteUrl(base:string,path:string){
 return `${noTrailingSlash(base)}${path.startsWith('/')?path:`/${path}`}`;
}

/** True for URLs that only work on the developer's machine. */
export function isLocalUrl(value:string){
 try{
  const host=new URL(value).hostname;
  return host==='localhost'||host==='127.0.0.1'||host==='[::1]'||host.endsWith('.local');
 }catch{return false}
}
