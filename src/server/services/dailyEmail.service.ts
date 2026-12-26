import {addDays,formatDateKey,todayKey} from '../../utils/daily';
import {SAMPLE_FIGURES,renderMail,renderMailText,sanitizeMailHtml} from '../../utils/mail';
import type {BroadcastInput,MailContent,MailFigures,MailRenderOptions,MailTemplate} from '../../utils/mail';
import type {DailyEmailSettingsRow,EmailTemplateRow} from '../db/schema';
import * as dailyModel from '../models/daily.model';
import * as mailModel from '../models/mail.model';
import type {EmailRecipient} from '../models/mail.model';
import {mailProvider,sendMail} from './mail.service';
import {buildUnsubscribeUrl} from '../utils/mailToken';

/** A stand-in player id so the test/preview mails still carry a working-looking link. */
const SAMPLE_USER_ID='00000000-0000-4000-8000-000000000000';

/**
 * The morning digest and one-off broadcasts.
 *
 * The HTML/CSS design lives in the `email_templates` row and is edited from the
 * Vault; here we only fill in the words and the per-player numbers. Sending is
 * idempotent per player per day (digest) or per broadcast (broadcasts).
 */

export type DigestPassTrigger='cron'|'manual'|'test';

export interface DigestPassResult{
 status:'sent'|'disabled'|'not-due'|'already-sent'|'no-provider';
 sent:number;
 failed:number;
 total:number;
 skipped?:number;
}

/** The numbers a mail can print; a test send uses the sample figures. */
export type DigestFigures=MailFigures;

/** A digest settings row and a MailContent carry the same words; normalise both. */
function toContent(s:DailyEmailSettingsRow|MailContent):MailContent{
 return{subject:s.subject,headline:s.headline,message:s.message,ctaLabel:s.ctaLabel,appUrl:s.appUrl,blocks:s.blocks};
}

/** The daily digest content for one settings row. */
function contentFromSettings(s:DailyEmailSettingsRow):MailContent{
 return toContent(s);
}

/** A broadcast shows no stat rows; only the optional daily-theme card. */
function contentFromBroadcast(input:BroadcastInput):MailContent{
 return{
  subject:input.subject,headline:input.headline,message:input.message,ctaLabel:input.ctaLabel,appUrl:input.appUrl,
  blocks:{yesterday:false,bestScore:false,totalScore:false,accuracy:false,streak:false,rank:false,dailyTheme:input.includeTheme},
 };
}

function templateFromRow(row:EmailTemplateRow):MailTemplate{
 return{html:row.html,css:row.css,updatedAt:row.updatedAt.toISOString()};
}

function buildMail(template:MailTemplate,content:MailContent,opts:MailRenderOptions){
 const{subject,html}=renderMail(template,content,opts);
 return{subject,text:renderMailText(content,opts),html};
}

export function dateLabel(key:string){
 return formatDateKey(key);
}

function dayLabel(key:string){
 return new Date(`${key}T00:00:00`).toLocaleDateString(undefined,{weekday:'long'});
}

function figuresFor(row:EmailRecipient):MailFigures{
 return{
  totalScore:row.totalScore,bestScore:row.bestScore,gamesPlayed:row.gamesPlayed,
  correctAnswers:row.correctAnswers,questionsAnswered:row.questionsAnswered,
  bestStreak:row.bestStreak,rank:row.rank,yesterday:row.yesterday,
 };
}

function todayTheme(now=new Date()){
 return dailyModel.findChallengeByDate(todayKey(now)).then(row=>row?.theme??null).catch(()=>null);
}

const BATCH_SIZE=50;
/** Small pause between provider calls keeps free-tier rate limits happy. */
const SEND_GAP_MS=120;
const CONCURRENCY=4;

function delay(ms:number){
 return new Promise<void>(resolve=>{setTimeout(resolve,ms)});
}

/** True once the owner's send time has passed on the server clock. */
export function isDigestDue(settings:DailyEmailSettingsRow,now=new Date()){
 const minutes=now.getHours()*60+now.getMinutes();
 return minutes>=settings.sendHour*60+settings.sendMinute;
}

/**
 * Sends today's digest to every player who has not had it yet.
 * `cron` respects the enabled flag, the send time and "already sent today";
 * `manual` only skips players already marked `sent`, so it doubles as a retry.
 */
export async function sendDailyDigest(trigger:Exclude<DigestPassTrigger,'test'>,now=new Date()):Promise<DigestPassResult>{
 const settings=await mailModel.ensureSettings();
 const today=todayKey(now);

 if(trigger==='cron'){
  if(!settings.enabled)return{status:'disabled',sent:0,failed:0,total:0};
  if(settings.lastSentOn===today)return{status:'already-sent',sent:0,failed:0,total:0};
  if(!isDigestDue(settings,now))return{status:'not-due',sent:0,failed:0,total:0};
 }

 if(mailProvider()==='none')return{status:'no-provider',sent:0,failed:0,total:0};

 const template=templateFromRow(await mailModel.ensureTemplate());
 const content=contentFromSettings(settings);
 const yesterday=addDays(today,-1);
 const theme=await todayTheme(now);
 const runStart=now;

 let sent=0,failed=0,total=0;
 // Every attempt writes a log row stamped now, so the pending query returns a
 // fresh batch each round and failed rows wait for the next run instead of
 // being retried in the same loop.
 for(let round=0;round<1_000;round+=1){
  const rows=await mailModel.listPendingRecipients({sendDate:today,yesterday,since:runStart,limit:BATCH_SIZE});
  if(rows.length===0)break;
  for(let index=0;index<rows.length;index+=CONCURRENCY){
   const chunk=rows.slice(index,index+CONCURRENCY);
   await Promise.all(chunk.map(async row=>{
    const name=row.username?.trim()||'there';
    const mail=buildMail(template,content,{
     name,figures:figuresFor(row),theme,dayLabel:dayLabel(today),dateLabel:dateLabel(today),
     unsubscribeUrl:buildUnsubscribeUrl(content.appUrl,row.id),
    });
    const result=await sendMail(row.email,mail);
    if(result.sent){
     sent+=1;
     await mailModel.recordSend({userId:row.id,sendDate:today,status:'sent'});
    }else{
     failed+=1;
     await mailModel.recordSend({userId:row.id,sendDate:today,status:'failed',error:result.error??'send failed'});
    }
    total+=1;
   }));
   if(index+CONCURRENCY<rows.length)await delay(SEND_GAP_MS);
  }
 }

 await mailModel.markSent(today,sent,now);
 console.log(`[mail] daily digest ${today}: ${sent} sent, ${failed} failed`);
 return{status:'sent',sent,failed,total};
}

/** Renders one digest mail (used by the test send and the preview). */
export function renderDigest(context:{
 settings:DailyEmailSettingsRow|MailContent;
 template:MailTemplate;
 name:string;
 figures:MailFigures;
 theme:string|null;
 dayLabel:string;
 dateLabel:string;
 unsubscribeUrl:string;
}){
 return buildMail(context.template,toContent(context.settings),{
  name:context.name,figures:context.figures,theme:context.theme,dayLabel:context.dayLabel,dateLabel:context.dateLabel,
  unsubscribeUrl:context.unsubscribeUrl,
 });
}

/** Sends one preview mail to `to` using sample numbers, without touching the log. */
export async function sendDigestTest(to:string,now=new Date()){
 const settings=await mailModel.ensureSettings();
 if(mailProvider()==='none')return{sent:false,error:'No email provider is configured on this server.'};
 const template=templateFromRow(await mailModel.ensureTemplate());
 const today=todayKey(now);
 const theme=await todayTheme(now);
 const mail=renderDigest({
  settings,name:'Tushar',figures:SAMPLE_FIGURES,theme,
  dayLabel:dayLabel(today),dateLabel:dateLabel(today),template,
  unsubscribeUrl:buildUnsubscribeUrl(settings.appUrl,SAMPLE_USER_ID),
 });
 const result=await sendMail(to,{...mail,subject:`[Test] ${mail.subject}`});
 return{sent:result.sent,error:result.error};
}

/* ---- One-off broadcasts ---- */

/** Preview a broadcast to one address (the owner's), without recording it. */
export async function sendBroadcastTest(input:BroadcastInput,to:string,now=new Date()){
 if(mailProvider()==='none')return{sent:false,error:'No email provider is configured on this server.'};
 const template=templateFromRow(await mailModel.ensureTemplate());
 const today=todayKey(now);
 const theme=input.includeTheme?await todayTheme(now):null;
 const mail=buildMail(template,contentFromBroadcast(input),{
  name:'Tushar',figures:SAMPLE_FIGURES,theme,dayLabel:dayLabel(today),dateLabel:dateLabel(today),
  unsubscribeUrl:buildUnsubscribeUrl(input.appUrl,SAMPLE_USER_ID),
 });
 const result=await sendMail(to,{...mail,subject:`[Test] ${mail.subject}`});
 return{sent:result.sent,error:result.error};
}

export interface BroadcastResult{id:string;sent:number;failed:number;total:number}

/** Shared send loop for a new broadcast or a retry of an existing one. */
async function broadcastPass(
 template:MailTemplate,
 content:MailContent,
 broadcastId:string,
 theme:string|null,
 now:Date,
):Promise<{sent:number;failed:number;total:number}>{
 const runStart=new Date();
 let sent=0,failed=0,total=0;
 for(let round=0;round<1_000;round+=1){
  const rows=await mailModel.listBroadcastRecipients({broadcastId,since:runStart,limit:BATCH_SIZE});
  if(rows.length===0)break;
  for(let index=0;index<rows.length;index+=CONCURRENCY){
   const chunk=rows.slice(index,index+CONCURRENCY);
   await Promise.all(chunk.map(async row=>{
    const name=row.username?.trim()||'there';
    const mail=buildMail(template,content,{
     name,figures:SAMPLE_FIGURES,theme,dayLabel:dayLabel(todayKey(now)),dateLabel:dateLabel(todayKey(now)),
     unsubscribeUrl:buildUnsubscribeUrl(content.appUrl,row.id),
    });
    const result=await sendMail(row.email,mail);
    if(result.sent){
     sent+=1;
     await mailModel.recordBroadcastSend({broadcastId,userId:row.id,status:'sent'});
    }else{
     failed+=1;
     await mailModel.recordBroadcastSend({broadcastId,userId:row.id,status:'failed',error:result.error??'send failed'});
    }
    total+=1;
   }));
   if(index+CONCURRENCY<rows.length)await delay(SEND_GAP_MS);
  }
 }
 return{sent,failed,total};
}

/**
 * Creates the broadcast row, then mails every player who has an email once.
 * The per-player log makes it idempotent: already-`sent` players are skipped,
 * so calling this again only retries the failures.
 */
export async function sendBroadcast(input:BroadcastInput,now=new Date()):Promise<BroadcastResult>{
 if(mailProvider()==='none')throw new Error('No email provider is configured on this server.');
 const template=templateFromRow(await mailModel.ensureTemplate());
 const content=contentFromBroadcast(input);
 const broadcast=await mailModel.createBroadcast(input);
 const theme=input.includeTheme?await todayTheme(now):null;

 const{sent,failed,total}=await broadcastPass(template,content,broadcast.id,theme,now);
 await mailModel.finishBroadcast(broadcast.id,{sent,failed,total});
 console.log(`[mail] broadcast ${broadcast.id}: ${sent} sent, ${failed} failed of ${total}`);
 return{id:broadcast.id,sent,failed,total};
}

/** Retries a previous broadcast: only players not yet marked `sent` are mailed. */
export async function resendBroadcast(input:BroadcastInput,broadcastId:string,now=new Date()):Promise<BroadcastResult>{
 if(mailProvider()==='none')throw new Error('No email provider is configured on this server.');
 const existing=await mailModel.getBroadcast(broadcastId);
 if(!existing)throw new Error('That broadcast does not exist.');
 const template=templateFromRow(await mailModel.ensureTemplate());
 const content=contentFromBroadcast(input);
 const theme=input.includeTheme?await todayTheme(now):null;

 await broadcastPass(template,content,broadcastId,theme,now);
 const totals=await mailModel.broadcastCounts(broadcastId);
 await mailModel.finishBroadcast(broadcastId,{sent:totals.sent,failed:totals.failed,total:totals.sent+totals.failed});
 console.log(`[mail] broadcast retry ${broadcastId}: ${totals.sent} sent, ${totals.failed} failed`);
 return{id:broadcastId,sent:totals.sent,failed:totals.failed,total:totals.sent+totals.failed};
}

/** Stores a sanitised design. */
export function cleanTemplateHtml(html:string){
 return sanitizeMailHtml(html);
}
