import {timingSafeEqual} from 'node:crypto';
import {authConfig} from '../config/auth';

/** Admin requests are keyed by ADMIN_API_KEY (x-admin-key header or Bearer token). */

function adminKeyFrom(request:Request){
 const header=request.headers.get('x-admin-key')?.trim();
 if(header)return header;
 const auth=request.headers.get('authorization');
 return auth?.toLowerCase().startsWith('bearer ')?auth.slice(7).trim():'';
}

function timingSafeText(a:string,b:string){
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&timingSafeEqual(x,y);
}

let warnedMissingKey=false;

export function isAdminRequest(request:Request){
 const key=authConfig.adminApiKey;
 if(!key){
  if(!warnedMissingKey){
   warnedMissingKey=true;
   console.error('[admin] ADMIN_API_KEY is not set. Admin-only endpoints are disabled.');
  }
  return false;
 }
 const given=adminKeyFrom(request);
 return Boolean(given)&&timingSafeText(given,key);
}

export const adminDenied=()=>Response.json(
 {field:'form',message:'You do not have permission to change this.'},
 {status:403,headers:{'Cache-Control':'no-store'}},
);
