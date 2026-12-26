import {createHash,createHmac,randomInt,timingSafeEqual} from 'node:crypto';
import {
 VAULT_OTP_LENGTH,VAULT_OTP_MAX_ATTEMPTS,VAULT_OTP_RESEND_SECONDS,VAULT_OTP_TTL_SECONDS,VAULT_SESSION_TTL_MS,
} from '../../utils/vault';
import {MAIL_RE} from '../../utils/profile';
import {authConfig} from '../config/auth';
import {vaultConfig} from '../config/vault';
import {withTransaction} from '../db';
import * as adminOtpModel from '../models/adminOtp.model';
import {mailProvider,sendVaultOtpEmail} from '../services/mail.service';
import {del,getJson,setJson} from '../utils/cache';
import {clearVaultSessionCookie,createVaultSessionCookie,getVaultSession,revokeVaultSession} from '../utils/adminSession';
import * as adminSessionModel from '../models/adminSession.model';
import {rateLimit} from '../utils/rateLimit';

/** Owner-only control room login: email -> one-time code by mail -> signed HttpOnly session. */

const NO_STORE={'Cache-Control':'no-store'};
const RATE_WINDOW_SECONDS=15*60;

function json(data:unknown,status=200,extraHeaders:Record<string,string>={}){
 return Response.json(data,{status,headers:{...NO_STORE,...extraHeaders}});
}

function fail(status:number,field:string,message:string,extra:Record<string,unknown>={}){
 return Response.json({field,message,...extra},{status,headers:NO_STORE});
}

function tooMany(retryAfterSeconds:number){
 return Response.json(
  {field:'form',message:'Too many attempts. Wait a little before trying again.',retryAfterSeconds},
  {status:429,headers:{...NO_STORE,'Retry-After':String(retryAfterSeconds)}},
 );
}

async function readBody(request:Request):Promise<{body?:Record<string,unknown>;error?:Response}>{
 let payload:unknown;
 try{payload=await request.json()}
 catch{return{error:fail(400,'form','Send a JSON body with the login details.')}}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)){
  return{error:fail(400,'form','Send a JSON body with the login details.')}
 }
 return{body:payload as Record<string,unknown>};
}

function clientIp(request:Request){
 const forwarded=request.headers.get('x-forwarded-for');
 if(forwarded){
  const first=forwarded.split(',')[0]?.trim();
  if(first)return first;
 }
 return request.headers.get('x-real-ip')?.trim()||'local';
}

/** Cooldown is tracked per email hash for every email (allowed or not), so responses don't reveal the owner email. */
function cooldownKey(email:string){
 return `gkb:v1:vault:cooldown:${createHash('sha256').update(email).digest('hex').slice(0,24)}`;
}

function codeHash(email:string,code:string){
 if(!authConfig.sessionSecret)throw new Error('SESSION_SECRET is missing.');
 return createHmac('sha256',authConfig.sessionSecret).update(`vault-otp:${email}:${code}`).digest('hex');
}

const INVALID_CODE="That code isn't right or has expired. Send a new one.";

export const vaultAuthController={
 /** GET session -> whether this browser already has a valid control-room cookie. */
 async session(request:Request){
  const session=await getVaultSession(request);
  return json({
   authed:!!session,
   email:session?.email??null,
   expiresAt:session?new Date(session.expiresAt).toISOString():null,
  });
 },

 /**
  * POST request-otp {email}: emails a 6-digit code to the owner email only.
  * Any other email gets the same success response (no code sent, no cooldown leak)
  * so visitors can't probe which email has access.
  */
 async requestOtp(request:Request){
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const raw=parsed.body!.email;
  const email=typeof raw==='string'?raw.trim().toLowerCase():'';
  if(!MAIL_RE.test(email)||email.length>254)return fail(400,'email','Enter a valid email address.');

  const ip=clientIp(request);
  const ipLimit=await rateLimit('vault-otp-ip',ip,20,RATE_WINDOW_SECONDS);
  if(!ipLimit.allowed)return tooMany(ipLimit.retryAfterSeconds);
  const emailLimit=await rateLimit('vault-otp-email',email,6,RATE_WINDOW_SECONDS);
  if(!emailLimit.allowed)return tooMany(emailLimit.retryAfterSeconds);

  const cdKey=cooldownKey(email);
  const cooldown=await getJson<{until:number}>(cdKey);
  if(cooldown&&cooldown.until>Date.now()){
   const wait=Math.max(1,Math.ceil((cooldown.until-Date.now())/1000));
   return Response.json(
    {field:'form',message:`Wait ${wait}s before asking for a new code.`,retryAfterSeconds:wait},
    {status:429,headers:{...NO_STORE,'Retry-After':String(wait)}},
   );
  }

  const base={ok:true,expiresInSeconds:VAULT_OTP_TTL_SECONDS,resendInSeconds:VAULT_OTP_RESEND_SECONDS};
  const startCooldown=()=>setJson(cdKey,{until:Date.now()+VAULT_OTP_RESEND_SECONDS*1000},VAULT_OTP_RESEND_SECONDS);

  // Unknown email: pretend everything is fine, send nothing.
  if(email!==vaultConfig.ownerEmail){
   await startCooldown();
   return json(base);
  }

  if(!authConfig.sessionSecret){
   console.error('[vault] SESSION_SECRET is missing; cannot create login codes.');
   return fail(500,'form','Login is not configured on the server yet.');
  }

  const provider=mailProvider();
  if(provider==='none'&&vaultConfig.isProduction){
   console.error('[vault] No email provider configured. Set RESEND_API_KEY or SMTP_HOST in .env.');
   return fail(503,'form',"Email delivery isn't set up yet. Add mail settings on the server.");
  }

  const code=String(randomInt(0,10**VAULT_OTP_LENGTH)).padStart(VAULT_OTP_LENGTH,'0');
  const now=new Date();
  const expiresAt=new Date(now.getTime()+vaultConfig.otpTtlSeconds*1000);
  const hash=codeHash(email,code);
  await withTransaction(async tx=>{
   await adminOtpModel.invalidateOpenOtps(email,tx);
   await adminOtpModel.createOtp({email,codeHash:hash,expiresAt},tx);
  });
  void adminOtpModel.pruneOldOtps().catch(()=>undefined);

  if(provider==='none'){
   // Local development without mail settings: the code is only written to the
   // server log. It is never returned to the client.
   console.log(`[vault] Local dev login code for ${email}: ${code} (expires in ${Math.round(vaultConfig.otpTtlSeconds/60)} min)`);
   await startCooldown();
   return json(base);
  }

  const minutes=Math.round(vaultConfig.otpTtlSeconds/60);
  const sent=await sendVaultOtpEmail(email,code,minutes);
  if(!sent.sent){
   await adminOtpModel.invalidateOpenOtps(email);
   await del(cdKey);
   return fail(502,'form',"Couldn't send the email. Try again in a moment.");
  }
  await startCooldown();
  return json(base);
 },

 /** POST verify-otp {email, code}: single-use, attempt-limited code check; sets the session cookie. */
 async verifyOtp(request:Request){
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const rawEmail=parsed.body!.email;
  const rawCode=parsed.body!.code;
  const email=typeof rawEmail==='string'?rawEmail.trim().toLowerCase():'';
  const code=typeof rawCode==='string'||typeof rawCode==='number'?String(rawCode).trim():'';
  if(!MAIL_RE.test(email)||email.length>254)return fail(400,'email','Enter a valid email address.');
  if(!new RegExp(`^\\d{${VAULT_OTP_LENGTH}}$`).test(code)){
   return fail(400,'code',`Enter the ${VAULT_OTP_LENGTH}-digit code from your email.`);
  }

  const ipLimit=await rateLimit('vault-verify-ip',clientIp(request),30,RATE_WINDOW_SECONDS);
  if(!ipLimit.allowed)return tooMany(ipLimit.retryAfterSeconds);

  const invalid=()=>fail(400,'code',INVALID_CODE);
  if(email!==vaultConfig.ownerEmail||!authConfig.sessionSecret)return invalid();

  const expectedHash=codeHash(email,code);
  const outcome=await withTransaction(async tx=>{
   const otp=await adminOtpModel.lockLatestOpenOtp(email,tx);
   const now=new Date();
   if(!otp)return 'invalid' as const;
   if(otp.expiresAt.getTime()<=now.getTime()||otp.attempts>=VAULT_OTP_MAX_ATTEMPTS){
    await adminOtpModel.consumeOtp(otp.id,now,tx);
    return 'invalid' as const;
   }
   const a=Buffer.from(expectedHash,'hex');
   const b=Buffer.from(otp.codeHash,'hex');
   const matches=a.length===b.length&&timingSafeEqual(a,b);
   if(!matches){
    const updated=await adminOtpModel.bumpOtpAttempts(otp.id,tx);
    if((updated?.attempts??VAULT_OTP_MAX_ATTEMPTS)>=VAULT_OTP_MAX_ATTEMPTS){
     await adminOtpModel.consumeOtp(otp.id,now,tx);
    }
    return 'invalid' as const;
   }
   // Single use: every open code for this email is burned, including this one.
   await adminOtpModel.invalidateOpenOtps(email,tx);
   return 'ok' as const;
  });

  if(outcome!=='ok')return invalid();
  const session=await adminSessionModel.createSession({email,expiresAt:new Date(Date.now()+VAULT_SESSION_TTL_MS)});
  void adminSessionModel.pruneOldSessions().catch(()=>undefined);
  return json({ok:true,email},200,{'Set-Cookie':createVaultSessionCookie(request,session)});
 },

 /** POST logout: clears the control-room cookie. */
 async logout(request:Request){
  await revokeVaultSession(request);
  return json({ok:true},200,{'Set-Cookie':clearVaultSessionCookie(request)});
 },
};

