import {createHmac,timingSafeEqual} from 'node:crypto';
import {VAULT_SESSION_TTL_MS} from '../../utils/vault';
import {authConfig} from '../config/auth';
import {vaultConfig} from '../config/vault';
import * as adminSessionModel from '../models/adminSession.model';
import {readCookie,serializeCookie} from './session';

/** Separate signed cookie for the owner-only control room. Never mixed with player sessions. */
export const VAULT_COOKIE='gkb_vault';
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface VaultSession{email:string;expiresAt:number;sessionId:string}
interface ParsedToken{email:string;expiresAt:number;sessionId:string}

function sign(payload:string){
 if(!authConfig.sessionSecret)throw new Error('SESSION_SECRET is missing.');
 return createHmac('sha256',authConfig.sessionSecret).update(`vault-session:${payload}`).digest('base64url');
}

function encodeEmail(email:string){
 return Buffer.from(email.toLowerCase(),'utf8').toString('base64url');
}

function decodeEmail(value:string){
 try{return Buffer.from(value,'base64url').toString('utf8').toLowerCase()}catch{return ''}
}

function equalText(a:string,b:string){
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&timingSafeEqual(x,y);
}

/** `<base64url(email)>.<expiresAt>.<sessionId>.<hmac>` in an HttpOnly, SameSite=Strict cookie. */
export function createVaultSessionCookie(
 request:Request,
 session:{id:string;email:string;expiresAt:Date|number},
){
 const expiresAt=typeof session.expiresAt==='number'?session.expiresAt:session.expiresAt.getTime();
 const payload=`${encodeEmail(session.email)}.${expiresAt}.${session.id}`;
 const value=`${payload}.${sign(payload)}`;
 return serializeCookie(request,VAULT_COOKIE,value,Math.max(1,Math.floor((expiresAt-Date.now())/1000)),'Strict');
}

export function clearVaultSessionCookie(request:Request){
 return serializeCookie(request,VAULT_COOKIE,'',0,'Strict');
}

/** Verifies the cookie signature, expiry, owner email and session id shape (no database hit). */
function parseToken(request:Request):ParsedToken|null{
 if(!authConfig.sessionSecret)return null;
 const raw=readCookie(request,VAULT_COOKIE);
 if(!raw)return null;
 const parts=raw.split('.');
 if(parts.length!==4)return null;
 const [encoded,expiresRaw,sessionId,signature]=parts;
 const expiresAt=Number(expiresRaw);
 if(!Number.isFinite(expiresAt)||expiresAt<Date.now())return null;
 if(!UUID_RE.test(sessionId))return null;
 if(!equalText(signature,sign(`${encoded}.${expiresRaw}.${sessionId}`)))return null;
 const email=decodeEmail(encoded);
 if(!email||email!==vaultConfig.ownerEmail)return null;
 return{email,expiresAt,sessionId};
}

/**
 * Returns the admin session only when the cookie is valid AND the matching
 * server-side session row is still active (not revoked, not expired).
 */
export async function getVaultSession(request:Request):Promise<VaultSession|null>{
 const token=parseToken(request);
 if(!token)return null;
 try{
  const row=await adminSessionModel.findActiveSession(token.sessionId,token.email);
  if(!row)return null;
  return{email:row.email,expiresAt:row.expiresAt.getTime(),sessionId:row.id};
 }catch(err){
  console.error('[vault] session check failed:',err instanceof Error?err.message:err);
  return null;
 }
}

/** Marks the cookie's session revoked so even a copied cookie stops working. */
export async function revokeVaultSession(request:Request):Promise<void>{
 const token=parseToken(request);
 if(!token)return;
 try{await adminSessionModel.revokeSession(token.sessionId,token.email)}
 catch(err){console.error('[vault] session revoke failed:',err instanceof Error?err.message:err)}
}

export {VAULT_SESSION_TTL_MS};
