import nodemailer from 'nodemailer';
import {vaultConfig} from '../config/vault';

/**
 * Sends mail for the owner (login codes) and the morning digest.
 * Providers: Resend (RESEND_API_KEY) or SMTP (SMTP_HOST, ...). When neither is
 * configured the caller decides whether to fall back to a local dev code.
 */
export type MailProvider='resend'|'smtp'|'none';
export interface MailSendResult{sent:boolean;provider:MailProvider;error?:string}
export type OtpMailResult=MailSendResult;
export interface MailMessage{subject:string;text:string;html:string}

export function mailProvider():MailProvider{
 if(vaultConfig.resendApiKey)return 'resend';
 if(vaultConfig.smtpHost)return 'smtp';
 return 'none';
}

function content(code:string,minutes:number){
 const subject=`Your BrainRot control room code: ${code}`;
 const text=[
  `Your BrainRot control room code is ${code}`,
  '',
  `It expires in ${minutes} minutes and works only once.`,
  "If you didn't ask for this code, ignore this email.",
 ].join('\n');
 const html=`<!doctype html>
<html><body style="margin:0;padding:32px 16px;background:#F5F0E6;font-family:Arial,Helvetica,sans-serif;color:#24251F">
 <div style="max-width:440px;margin:0 auto;background:#FFFFFF;border:2px solid #24251F;border-radius:24px;padding:28px">
  <div style="font-family:Arial,Helvetica,sans-serif;font-size:24px;font-weight:800;letter-spacing:-.5px">BrainRot <span style="color:#FF795E">Vault</span></div>
  <p style="margin:18px 0 0;font-size:16px;line-height:1.5">Use this one-time code to open the control room. It expires in ${minutes} minutes.</p>
  <div style="margin:22px 0;padding:16px 8px;background:#C7F36B;border:2px solid #24251F;border-radius:16px;text-align:center;font-size:38px;line-height:1;font-weight:800;letter-spacing:10px;color:#24251F">${code}</div>
  <p style="margin:0;font-size:13px;line-height:1.5;color:#5B5C53">Only you can use this code. If you didn't ask for it, ignore this email.</p>
 </div>
</body></html>`;
 return{subject,text,html};
}

async function sendWithResend(to:string,mail:MailMessage){
 const res=await fetch('https://api.resend.com/emails',{
  method:'POST',
  headers:{Authorization:`Bearer ${vaultConfig.resendApiKey}`,'Content-Type':'application/json'},
  body:JSON.stringify({from:vaultConfig.mailFrom,to:[to],subject:mail.subject,text:mail.text,html:mail.html}),
  signal:AbortSignal.timeout(12_000),
 });
 if(!res.ok){
  let detail='';
  try{detail=(await res.text()).slice(0,200)}catch{/* ignore */}
  throw new Error(`Resend responded ${res.status}${detail?`: ${detail}`:''}`);
 }
}

async function sendWithSmtp(to:string,mail:MailMessage){
 // A Resend sender address cannot be used over SMTP, so fall back to the SMTP
 // account itself when MAIL_FROM is the Resend default.
 const from=vaultConfig.smtpUser&&vaultConfig.mailFrom.includes('resend.dev')
  ?`BrainRot <${vaultConfig.smtpUser}>`
  :vaultConfig.mailFrom;
 const transport=nodemailer.createTransport({
  host:vaultConfig.smtpHost,
  port:vaultConfig.smtpPort,
  secure:vaultConfig.smtpSecure,
  auth:vaultConfig.smtpUser?{user:vaultConfig.smtpUser,pass:vaultConfig.smtpPass}:undefined,
  connectionTimeout:12_000,
  greetingTimeout:10_000,
  socketTimeout:20_000,
 });
 try{
  await transport.sendMail({from,to,subject:mail.subject,text:mail.text,html:mail.html});
 }finally{
  transport.close();
 }
}

/** Sends one message through the configured provider. */
export async function sendMail(to:string,mail:MailMessage):Promise<MailSendResult>{
 const provider=mailProvider();
 if(provider==='none')return{sent:false,provider};
 try{
  if(provider==='resend')await sendWithResend(to,mail);
  else await sendWithSmtp(to,mail);
  return{sent:true,provider};
 }catch(err){
  console.error(`[mail] ${provider} email failed:`,err instanceof Error?err.message:err);
  return{sent:false,provider,error:err instanceof Error?err.message:'send failed'};
 }
}

export async function sendVaultOtpEmail(to:string,code:string,minutes:number):Promise<OtpMailResult>{
 return sendMail(to,content(code,minutes));
}
