import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {authConfig} from '../config/auth';

export const SESSION_COOKIE='gkb_session';
const STATE_COOKIE='gkb_oauth_state';
const SESSION_TTL_MS=30*24*60*60*1000; // 30 days
const STATE_TTL_SECONDS=10*60; // 10 minutes to finish the Google consent screen

function sign(payload:string){
 if(!authConfig.sessionSecret)throw new Error('SESSION_SECRET is missing.');
 return createHmac('sha256',authConfig.sessionSecret).update(payload).digest('base64url');
}

export function isSecure(request:Request){
 const forwarded=request.headers.get('x-forwarded-proto');
 if(forwarded)return forwarded.split(',')[0].trim()==='https';
 return new URL(request.url).protocol==='https:';
}

export function serializeCookie(request:Request,name:string,value:string,maxAge:number,sameSite:'Lax'|'Strict'='Lax'){
 return `${name}=${value}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${maxAge}${isSecure(request)?'; Secure':''}`;
}

export function readCookie(request:Request,name:string){
 const header=request.headers.get('cookie');
 if(!header)return null;
 for(const part of header.split(';')){
  const i=part.indexOf('=');
  if(i<0)continue;
  if(part.slice(0,i).trim()===name){
   try{return decodeURIComponent(part.slice(i+1).trim())}catch{return part.slice(i+1).trim()}
  }
 }
 return null;
}

/** Signed httpOnly session cookie: `<userId>.<expiresAt>.<hmac>`. */
export function createSessionCookie(request:Request,userId:string){
 const expiresAt=Date.now()+SESSION_TTL_MS;
 const payload=`${userId}.${expiresAt}`;
 return serializeCookie(request,SESSION_COOKIE,`${payload}.${sign(payload)}`,Math.floor(SESSION_TTL_MS/1000));
}

export function clearSessionCookie(request:Request){
 return serializeCookie(request,SESSION_COOKIE,'',0);
}

const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns the signed-in user's id, or null when the cookie is missing, tampered or expired. */
export function getSessionUserId(request:Request):string|null{
 if(!authConfig.sessionSecret)return null;
 const raw=readCookie(request,SESSION_COOKIE);
 if(!raw)return null;
 const parts=raw.split('.');
 if(parts.length!==3)return null;
 const [userId,expiresAt,signature]=parts;
 if(!UUID_RE.test(userId))return null;
 const expected=sign(`${userId}.${expiresAt}`);
 const a=Buffer.from(signature),b=Buffer.from(expected);
 if(a.length!==b.length||!timingSafeEqual(a,b))return null;
 if(!Number.isFinite(Number(expiresAt))||Number(expiresAt)<Date.now())return null;
 return userId;
}

/** Random OAuth state stored in a short-lived cookie and checked on the callback. */
export function createOAuthState(){
 return randomBytes(24).toString('base64url');
}

export function createStateCookie(request:Request,state:string){
 return serializeCookie(request,STATE_COOKIE,state,STATE_TTL_SECONDS);
}

export function clearStateCookie(request:Request){
 return serializeCookie(request,STATE_COOKIE,'',0);
}

export function readStateCookie(request:Request){
 return readCookie(request,STATE_COOKIE);
}
