import {createHmac,timingSafeEqual} from 'node:crypto';
import {VAULT_API} from '../../utils/vault';
import {authConfig} from '../config/auth';

/**
 * Signed "unsubscribe" links. The link is clicked from an email, so there is no
 * session — the HMAC (keyed with SESSION_SECRET) is the proof. It is stable and
 * never expires, so an old mail still opts the player out.
 */
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(userId:string){
 if(!authConfig.sessionSecret)throw new Error('SESSION_SECRET is missing.');
 return createHmac('sha256',authConfig.sessionSecret).update(`unsubscribe:${userId}`).digest('base64url');
}

export function unsubscribeToken(userId:string){
 return sign(userId);
}

export function verifyUnsubscribeToken(userId:string,token:string){
 if(!UUID_RE.test(userId)||!token)return false;
 const a=Buffer.from(token),b=Buffer.from(sign(userId));
 return a.length===b.length&&timingSafeEqual(a,b);
}

/** `https://host` from an app URL, falling back to the value itself. */
export function originOf(appUrl:string){
 try{return new URL(appUrl).origin}catch{return appUrl}
}

/** The public link placed in every mail: `<origin>/api/<vault>/unsubscribe?u=..&token=..`. */
export function buildUnsubscribeUrl(appUrl:string,userId:string){
 const key=sign(userId);
 return `${originOf(appUrl)}${VAULT_API}/unsubscribe?u=${encodeURIComponent(userId)}&token=${encodeURIComponent(key)}`;
}
