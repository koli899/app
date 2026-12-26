import {
 DEFAULT_EMAIL_BLOCKS,EMAIL_BLOCK_INFO,EMAIL_CTA_MAX,EMAIL_CTA_MIN,EMAIL_HEADLINE_MAX,EMAIL_HEADLINE_MIN,
 EMAIL_MESSAGE_MAX,EMAIL_SUBJECT_MAX,EMAIL_SUBJECT_MIN,EMAIL_URL_MAX,TEMPLATE_CSS_MAX,TEMPLATE_HTML_MAX,isHttpUrl,
} from '../../utils/mail';
import type {BroadcastInput,EmailBlocks} from '../../utils/mail';
import {vaultConfig} from '../config/vault';
import {ensureDailyEmailCron, runDailyEmailPass} from '../jobs/dailyEmail.job';
import type {DailyEmailSettingsRow,EmailTemplateRow,MailBroadcastRow} from '../db/schema';
import * as mailModel from '../models/mail.model';
import {cleanTemplateHtml,resendBroadcast,sendBroadcast,sendBroadcastTest,sendDigestTest} from '../services/dailyEmail.service';
import {mailProvider} from '../services/mail.service';
import {todayKey} from '../../utils/daily';

const NO_STORE={'Cache-Control':'no-store'};

function json(data:unknown,status=200){
 return Response.json(data,{status,headers:NO_STORE});
}
function fail(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:NO_STORE});
}
function logError(scope:string,err:unknown){
 console.error(`[mail-admin] ${scope}:`,err instanceof Error?err.message:err);
}

async function readBody(request:Request):Promise<{body?:Record<string,unknown>;error?:Response}>{
 let payload:unknown;
 try{payload=await request.json()}
 catch{return{error:fail(400,'form','Send a JSON body.')}}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)){
  return{error:fail(400,'form','Send a JSON body.')}
 }
 return{body:payload as Record<string,unknown>};
}

function text(value:unknown){
 return typeof value==='string'?value.trim():'';
}

function lengthOf(value:string){
 return [...value].length;
}

/** Shared validation for the words every mail shares, digest and broadcast alike. */
function parseContent(body:Record<string,unknown>):{content?:Omit<BroadcastInput,'includeTheme'>;error?:Response}{
 const subject=text(body.subject);
 if(lengthOf(subject)<EMAIL_SUBJECT_MIN||lengthOf(subject)>EMAIL_SUBJECT_MAX){
  return{error:fail(400,'subject',`Subject must be ${EMAIL_SUBJECT_MIN} to ${EMAIL_SUBJECT_MAX} characters.`)};
 }
 const headline=text(body.headline);
 if(lengthOf(headline)<EMAIL_HEADLINE_MIN||lengthOf(headline)>EMAIL_HEADLINE_MAX){
  return{error:fail(400,'headline',`Headline must be ${EMAIL_HEADLINE_MIN} to ${EMAIL_HEADLINE_MAX} characters.`)};
 }
 const message=text(body.message);
 if(lengthOf(message)>EMAIL_MESSAGE_MAX)return{error:fail(400,'message',`Message must be ${EMAIL_MESSAGE_MAX} characters or fewer.`)};
 const ctaLabel=text(body.ctaLabel);
 if(lengthOf(ctaLabel)<EMAIL_CTA_MIN||lengthOf(ctaLabel)>EMAIL_CTA_MAX){
  return{error:fail(400,'ctaLabel',`Button label must be ${EMAIL_CTA_MIN} to ${EMAIL_CTA_MAX} characters.`)};
 }
 const appUrl=text(body.appUrl);
 if(!appUrl||appUrl.length>EMAIL_URL_MAX||!isHttpUrl(appUrl)){
  return{error:fail(400,'appUrl','Use a full http(s) link, e.g. https://brainrot.app.')};
 }
 return{content:{subject,headline,message,ctaLabel,appUrl}};
}

function readBlocks(value:unknown):EmailBlocks{
 const source=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
 const blocks={...DEFAULT_EMAIL_BLOCKS};
 for(const [key] of EMAIL_BLOCK_INFO){
  if(typeof source[key]==='boolean')blocks[key]=source[key] as boolean;
 }
 return blocks;
}

function publicSettings(row:DailyEmailSettingsRow){
 return{
  enabled:row.enabled,
  sendHour:row.sendHour,
  sendMinute:row.sendMinute,
  subject:row.subject,
  headline:row.headline,
  message:row.message,
  ctaLabel:row.ctaLabel,
  appUrl:row.appUrl,
  blocks:row.blocks,
  lastSentOn:row.lastSentOn,
  lastSentAt:row.lastSentAt?row.lastSentAt.toISOString():null,
  lastSentCount:row.lastSentCount,
  updatedAt:row.updatedAt.toISOString(),
 };
}

function publicBroadcast(row:MailBroadcastRow){
 return{
  id:row.id,subject:row.subject,headline:row.headline,
  status:row.status,sentCount:row.sentCount,failedCount:row.failedCount,total:row.total,
  createdAt:row.createdAt.toISOString(),finishedAt:row.finishedAt?row.finishedAt.toISOString():null,
 };
}

function publicTemplate(row:EmailTemplateRow){
 return{html:row.html,css:row.css,updatedAt:row.updatedAt.toISOString()};
}

async function campaignPayload(today=todayKey()){
 const [base,recipients,log,latest,broadcasts,template]=await Promise.all([
  mailModel.settingsWithCounters(today),
  mailModel.countRecipients(),
  mailModel.recentLog(20),
  mailModel.latestSend(),
  mailModel.recentBroadcasts(10),
  mailModel.ensureTemplate(),
 ]);
 return{
  settings:publicSettings(base.settings),
  recipients,
  sentToday:base.sentToday,
  failedToday:base.failedToday,
  provider:mailProvider(),
  latestSend:latest?{sendDate:latest.sendDate,createdAt:latest.createdAt.toISOString()}:null,
  log:log.map(item=>({
   id:item.id,userId:item.userId,username:item.username,email:item.email,
   status:item.status,error:item.error,createdAt:item.createdAt.toISOString(),
  })),
  broadcasts:broadcasts.map(publicBroadcast),
  template:publicTemplate(template),
 };
}

/**
 * Vault controller for the morning digest email and one-off broadcasts.
 * - GET  /email-campaign               -> settings, recipient count, provider, logs, broadcasts
 * - PUT  /email-campaign               -> save the daily digest
 * - POST /email-campaign/test          -> preview the digest to the owner
 * - POST /email-campaign/send          -> send today's digest now (retries failures)
 * - POST /email-campaign/broadcast/test -> preview a custom broadcast to the owner
 * - POST /email-campaign/broadcast      -> send a custom broadcast to everyone now
 * - POST /email-campaign/broadcast/:id/retry -> retry a broadcast's failures
 * - PUT  /email-campaign/design          -> save the shared HTML/CSS mail design
 * - POST /email-campaign/design/reset    -> restore the shipped design
 */
export const mailAdminController={
 async get(){
  // Visiting the panel is a cheap way to (re)start the in-process cron.
  ensureDailyEmailCron();
  try{
   return json(await campaignPayload());
  }catch(err){
   logError('could not load the email campaign',err);
   return fail(500,'form','Could not load the email settings. Try again.');
  }
 },

 async save(request:Request){
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const body=parsed.body!;

  if(typeof body.enabled!=='boolean')return fail(400,'enabled','Choose whether the daily email is on.');
  const hour=Number(body.sendHour);
  if(!Number.isInteger(hour)||hour<0||hour>23)return fail(400,'sendHour','Pick an hour between 0 and 23.');
  const minute=Number(body.sendMinute);
  if(!Number.isInteger(minute)||minute<0||minute>59)return fail(400,'sendMinute','Pick a minute between 0 and 59.');
  const content=parseContent(body);
  if(content.error)return content.error;

  try{
   await mailModel.saveSettings({
    enabled:body.enabled,sendHour:hour,sendMinute:minute,
    ...content.content!,
    blocks:readBlocks(body.blocks),
   });
   ensureDailyEmailCron();
   return json(await campaignPayload());
  }catch(err){
   logError('could not save the email settings',err);
   return fail(500,'form','Could not save the email settings. Try again.');
  }
 },

 async test(){
  if(mailProvider()==='none'){
   return fail(503,'form','No email provider is configured. Add RESEND_API_KEY or SMTP settings on the server.');
  }
  try{
   const result=await sendDigestTest(vaultConfig.ownerEmail);
   if(!result.sent)return fail(502,'form',`The test mail did not go out: ${result.error??'send failed'}`);
   return json({ok:true,to:vaultConfig.ownerEmail});
  }catch(err){
   logError('could not send the test mail',err);
   return fail(500,'form','Could not send the test mail. Try again.');
  }
 },

 async sendNow(){
  if(mailProvider()==='none'){
   return fail(503,'form','No email provider is configured. Add RESEND_API_KEY or SMTP settings on the server.');
  }
  const settings=await mailModel.getSettings();
  if(!settings)return fail(400,'form','Save the email settings before sending.');
  try{
   const result=await runDailyEmailPass('manual');
   if(!result)return fail(500,'form','The send pass failed. Check the server log.');
   return json(result);
  }catch(err){
   logError('could not send the digest',err);
   return fail(500,'form','Could not send the digest. Try again.');
  }
 },

 async broadcastTest(request:Request){
  if(mailProvider()==='none'){
   return fail(503,'form','No email provider is configured. Add RESEND_API_KEY or SMTP settings on the server.');
  }
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const content=parseContent(parsed.body!);
  if(content.error)return content.error;
  const includeTheme=parsed.body!.includeTheme===true;
  try{
   const result=await sendBroadcastTest({...content.content!,includeTheme},vaultConfig.ownerEmail);
   if(!result.sent)return fail(502,'form',`The test mail did not go out: ${result.error??'send failed'}`);
   return json({ok:true,to:vaultConfig.ownerEmail});
  }catch(err){
   logError('could not send the broadcast test',err);
   return fail(500,'form','Could not send the test mail. Try again.');
  }
 },

 async broadcastSend(request:Request){
  if(mailProvider()==='none'){
   return fail(503,'form','No email provider is configured. Add RESEND_API_KEY or SMTP settings on the server.');
  }
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const content=parseContent(parsed.body!);
  if(content.error)return content.error;
  const includeTheme=parsed.body!.includeTheme===true;
  try{
   const result=await sendBroadcast({...content.content!,includeTheme});
   return json(result);
  }catch(err){
   logError('could not send the broadcast',err);
   return fail(500,'form','Could not send the broadcast. Try again.');
  }
 },

 async broadcastRetry(request:Request,id:string){
  if(mailProvider()==='none'){
   return fail(503,'form','No email provider is configured. Add RESEND_API_KEY or SMTP settings on the server.');
  }
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)){
   return fail(400,'form','Send a valid broadcast id.');
  }
  try{
   const row=await mailModel.getBroadcast(id);
   if(!row)return fail(404,'form','That broadcast does not exist.');
   const result=await resendBroadcast({
    subject:row.subject,headline:row.headline,message:row.message,
    ctaLabel:row.ctaLabel,appUrl:row.appUrl,includeTheme:row.includeTheme,
   },id);
   return json(result);
  }catch(err){
   logError('could not retry the broadcast',err);
   return fail(500,'form','Could not retry the broadcast. Try again.');
  }
 },

 async saveDesign(request:Request){
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const html=typeof parsed.body!.html==='string'?parsed.body!.html:'';
  const css=typeof parsed.body!.css==='string'?parsed.body!.css:'';
  if(!html.trim())return fail(400,'html','The HTML template cannot be empty.');
  if([...html].length>TEMPLATE_HTML_MAX)return fail(400,'html',`Keep the HTML under ${TEMPLATE_HTML_MAX} characters.`);
  if([...css].length>TEMPLATE_CSS_MAX)return fail(400,'css',`Keep the CSS under ${TEMPLATE_CSS_MAX} characters.`);
  try{
   // Owners are trusted, but a stored template still goes out to every player.
   const cleaned=cleanTemplateHtml(html);
   if(!cleaned.trim())return fail(400,'html','That HTML had no usable markup left after cleaning.');
   const row=await mailModel.saveTemplate(cleaned,css);
   return json({template:publicTemplate(row)});
  }catch(err){
   logError('could not save the mail design',err);
   return fail(500,'form','Could not save the mail design. Try again.');
  }
 },

 async resetDesign(){
  try{
   const row=await mailModel.resetTemplate();
   return json({template:publicTemplate(row)});
  }catch(err){
   logError('could not reset the mail design',err);
   return fail(500,'form','Could not reset the mail design. Try again.');
  }
 },

 async log(request:Request){
  const limitRaw=new URL(request.url).searchParams.get('limit');
  const limit=Math.min(100,Math.max(1,Number(limitRaw)||25));
  try{
   const rows=await mailModel.recentLog(limit);
   return json({items:rows.map(item=>({
    id:item.id,userId:item.userId,username:item.username,email:item.email,
    status:item.status,error:item.error,createdAt:item.createdAt.toISOString(),
   }))});
  }catch(err){
   logError('could not load the email log',err);
   return fail(500,'form','Could not load the email log. Try again.');
  }
 },
};
