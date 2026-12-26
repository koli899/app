import {and,desc,eq,sql} from 'drizzle-orm';
import {DEFAULT_DAILY_EMAIL,DEFAULT_MAIL_CSS,DEFAULT_MAIL_HTML} from '../../utils/mail';
import type {EmailBlocks} from '../../utils/mail';
import {appBaseUrl,isLocalUrl} from '../config/app';
import {db} from '../db';
import type {DbClient} from '../db';
import {dailyEmailLog,dailyEmailSettings,emailTemplates,mailBroadcastLog,mailBroadcasts,userDayStats,users} from '../db/schema';
import type {DailyEmailSettingsRow,EmailTemplateRow,MailBroadcastRow} from '../db/schema';
import type {Transaction} from '../db';

/**
 * Models (M in MVC): database access for the morning digest email —
 * owner settings, recipients with their numbers, and the per-day send log.
 */

export const EMAIL_SETTINGS_KEY='daily';

export async function getSettings(client:DbClient=db):Promise<DailyEmailSettingsRow|null>{
 const [row]=await client.select().from(dailyEmailSettings).where(eq(dailyEmailSettings.key,EMAIL_SETTINGS_KEY)).limit(1);
 return row??null;
}

/** Returns the settings row, creating the defaults on first use. */
export async function ensureSettings(client:DbClient=db):Promise<DailyEmailSettingsRow>{
 const existing=await getSettings(client);
 if(existing){
  // The old default pointed at localhost. When this app runs on a real host,
  // heal it so email buttons and unsubscribe links point at the live site.
  if(isLocalUrl(existing.appUrl)&&!isLocalUrl(appBaseUrl)){
   const [healed]=await client.update(dailyEmailSettings)
    .set({appUrl:appBaseUrl,updatedAt:new Date()})
    .where(eq(dailyEmailSettings.key,EMAIL_SETTINGS_KEY))
    .returning();
   if(healed)return healed;
  }
  return existing;
 }
 await client.insert(dailyEmailSettings).values({
  key:EMAIL_SETTINGS_KEY,
  ...DEFAULT_DAILY_EMAIL,
  appUrl:appBaseUrl,
  blocks:{...DEFAULT_DAILY_EMAIL.blocks},
 }).onConflictDoNothing();
 const created=await getSettings(client);
 return created!;
}

export interface SettingsPatch{
 enabled:boolean;
 sendHour:number;
 sendMinute:number;
 subject:string;
 headline:string;
 message:string;
 ctaLabel:string;
 appUrl:string;
 blocks:EmailBlocks;
}

export async function saveSettings(patch:SettingsPatch,client:DbClient=db):Promise<DailyEmailSettingsRow>{
 const now=new Date();
 const [row]=await client.insert(dailyEmailSettings).values({
  key:EMAIL_SETTINGS_KEY,
  ...patch,
  updatedAt:now,
 }).onConflictDoUpdate({
  target:dailyEmailSettings.key,
  set:{...patch,updatedAt:now},
 }).returning();
 return row;
}

export async function markSent(date:string,count:number,now=new Date(),client:DbClient=db){
 await client.update(dailyEmailSettings).set({lastSentOn:date,lastSentAt:now,lastSentCount:count,updatedAt:now})
  .where(eq(dailyEmailSettings.key,EMAIL_SETTINGS_KEY));
}

export async function countRecipients(client:DbClient=db):Promise<number>{
 const res=await client.execute<{total:number}>(sql`select count(*)::int as total from users where btrim(email) <> '' and not email_opt_out`);
 return res.rows[0]?.total??0;
}

/** Marks a player as opted out (or back in) after they click the mail link. */
export async function setEmailOptOut(userId:string,optOut:boolean,client:DbClient=db){
 await client.update(users).set({emailOptOut:optOut,updatedAt:new Date()}).where(eq(users.id,userId));
}

/** True/false for an existing player; null when the id is unknown. */
export async function isEmailOptOut(userId:string,client:DbClient=db):Promise<boolean|null>{
 const [row]=await client.select({optOut:users.emailOptOut}).from(users).where(eq(users.id,userId)).limit(1);
 return row?row.optOut:null;
}

/** One player's digest numbers, as the email needs them. */
export interface EmailRecipient{
 id:string;email:string;username:string|null;
 totalScore:number;bestScore:number;gamesPlayed:number;correctAnswers:number;questionsAnswered:number;bestStreak:number;
 rank:number;
 yesterday:{score:number;gamesPlayed:number;correctAnswers:number;questionsAnswered:number};
}

/**
 * Players who still need today's email: nobody already marked `sent`, and
 * nobody already attempted since `since` (so retries happen on the next pass,
 * not in a loop).
 */
export async function listPendingRecipients(
 params:{sendDate:string;yesterday:string;since:Date;limit:number},
 client:DbClient=db,
):Promise<EmailRecipient[]>{
 const res=await client.execute<{
  id:string;email:string;username:string|null;
  total_score:string;best_score:number;games_played:number;correct_answers:number;questions_answered:number;best_streak:number;
  all_rank:string;
  y_score:number;y_games:number;y_correct:number;y_answered:number;
 }>(sql`
  with ranked as (
   select u.id, u.email, u.username,
    coalesce(a.score,0)::bigint as total_score,
    coalesce(a.highest_score,0)::int as best_score,
    coalesce(a.games_played,0)::int as games_played,
    coalesce(a.correct_answers,0)::int as correct_answers,
    coalesce(a.questions_answered,0)::int as questions_answered,
    coalesce(a.best_streak,0)::int as best_streak,
    coalesce(d.score,0)::int as y_score,
    coalesce(d.games_played,0)::int as y_games,
    coalesce(d.correct_answers,0)::int as y_correct,
    coalesce(d.questions_answered,0)::int as y_answered,
    rank() over (order by coalesce(a.score,0) desc, coalesce(a.highest_score,0) desc, u.created_at asc) as all_rank
   from users u
   left join user_stats a on a.user_id = u.id and a.period = 'all_time'
   left join user_day_stats d on d.user_id = u.id and d.day = ${params.yesterday}
   where btrim(u.email) <> '' and not u.email_opt_out
  )
  select * from ranked r
  where not exists (
   select 1 from daily_email_log l
   where l.user_id = r.id and l.send_date = ${params.sendDate}
     and (l.status = 'sent' or l.created_at >= ${params.since})
  )
  order by r.all_rank asc, r.id asc
  limit ${params.limit}
 `);
 return res.rows.map(row=>({
  id:row.id,email:row.email,username:row.username,
  totalScore:Number(row.total_score),bestScore:row.best_score,gamesPlayed:row.games_played,
  correctAnswers:row.correct_answers,questionsAnswered:row.questions_answered,bestStreak:row.best_streak,
  rank:Number(row.all_rank),
  yesterday:{score:row.y_score,gamesPlayed:row.y_games,correctAnswers:row.y_correct,questionsAnswered:row.y_answered},
 }));
}

/** Records a send attempt; a retry overwrites the earlier `failed` row. */
export async function recordSend(
 params:{userId:string;sendDate:string;status:'sent'|'failed';error?:string|null},
 client:DbClient=db,
){
 const error=params.error?params.error.slice(0,300):null;
 await client.insert(dailyEmailLog).values({
  userId:params.userId,sendDate:params.sendDate,status:params.status,error,createdAt:new Date(),
 }).onConflictDoUpdate({
  target:[dailyEmailLog.userId,dailyEmailLog.sendDate],
  set:{status:params.status,error,createdAt:new Date()},
 });
}

export async function countByStatus(sendDate:string,status:'sent'|'failed',client:DbClient=db):Promise<number>{
 const res=await client.execute<{total:number}>(sql`
  select count(*)::int as total from daily_email_log where send_date = ${sendDate} and status = ${status}
 `);
 return res.rows[0]?.total??0;
}

export interface EmailLogItem{
 id:string;userId:string;username:string|null;email:string;status:string;error:string|null;createdAt:Date;
}

export async function recentLog(limit=25,client:DbClient=db):Promise<EmailLogItem[]>{
 const rows=await client.select({
  id:dailyEmailLog.id,
  userId:dailyEmailLog.userId,
  username:users.username,
  email:users.email,
  status:dailyEmailLog.status,
  error:dailyEmailLog.error,
  createdAt:dailyEmailLog.createdAt,
 }).from(dailyEmailLog)
  .innerJoin(users,eq(dailyEmailLog.userId,users.id))
  .orderBy(desc(dailyEmailLog.createdAt))
  .limit(limit);
 return rows;
}

/** Latest send attempt across everybody (for the Vault header). */
export async function latestSend(client:DbClient=db){
 const [row]=await client.select({sendDate:dailyEmailLog.sendDate,createdAt:dailyEmailLog.createdAt})
  .from(dailyEmailLog).orderBy(desc(dailyEmailLog.createdAt)).limit(1);
 return row??null;
}

/** Today's per-player snapshot, written when a match finishes (inside its transaction). */
export async function upsertDayStats(
 userId:string,
 day:string,
 values:{score:number;highestScore:number;gamesPlayed:number;correctAnswers:number;questionsAnswered:number;bestStreak:number},
 tx:Transaction,
){
 const updatedAt=new Date();
 await tx.insert(userDayStats).values({userId,day,...values,updatedAt})
  .onConflictDoUpdate({target:[userDayStats.userId,userDayStats.day],set:{...values,updatedAt}});
}

/** Removes a player's day row (used when the Vault deletes a player). */
export async function deleteDayStats(userId:string,client:DbClient=db){
 await client.delete(userDayStats).where(eq(userDayStats.userId,userId));
}

export async function countSentFor(date:string,client:DbClient=db){
 return countByStatus(date,'sent',client);
}

/** Small helper for the controller: the row plus today's counters. */
export async function settingsWithCounters(today:string,client:DbClient=db){
 const settings=await ensureSettings(client);
 const [sentToday,failedToday]=await Promise.all([
  countByStatus(today,'sent',client),
  countByStatus(today,'failed',client),
 ]);
 return{settings,sentToday,failedToday};
}

/** Cron guard: has this player already received a mail today? */
export async function hasSentToday(userId:string,sendDate:string,client:DbClient=db){
 const [row]=await client.select({id:dailyEmailLog.id}).from(dailyEmailLog)
  .where(and(eq(dailyEmailLog.userId,userId),eq(dailyEmailLog.sendDate,sendDate),eq(dailyEmailLog.status,'sent')))
  .limit(1);
 return Boolean(row);
}

/* ---- One-off broadcasts ---- */

export async function createBroadcast(
 input:{subject:string;headline:string;message:string;ctaLabel:string;appUrl:string;includeTheme:boolean},
 client:DbClient=db,
):Promise<MailBroadcastRow>{
 const [row]=await client.insert(mailBroadcasts).values({...input,status:'sending',createdAt:new Date()}).returning();
 return row;
}

export async function getBroadcast(id:string,client:DbClient=db):Promise<MailBroadcastRow|null>{
 const [row]=await client.select().from(mailBroadcasts).where(eq(mailBroadcasts.id,id)).limit(1);
 return row??null;
}

export async function recentBroadcasts(limit=10,client:DbClient=db):Promise<MailBroadcastRow[]>{
 return client.select().from(mailBroadcasts).orderBy(desc(mailBroadcasts.createdAt)).limit(limit);
}

/**
 * Players still owed this broadcast: nobody marked `sent`, and nobody already
 * attempted since `since` (so a retry happens on the next run, not in a loop).
 */
export async function listBroadcastRecipients(
 params:{broadcastId:string;since:Date;limit:number},
 client:DbClient=db,
):Promise<{id:string;email:string;username:string|null}[]>{
 const res=await client.execute<{id:string;email:string;username:string|null}>(sql`
  select u.id, u.email, u.username
  from users u
  where btrim(u.email) <> '' and not u.email_opt_out
    and not exists (
     select 1 from mail_broadcast_log l
     where l.broadcast_id = ${params.broadcastId} and l.user_id = u.id
       and (l.status = 'sent' or l.created_at >= ${params.since})
    )
  order by u.created_at asc, u.id asc
  limit ${params.limit}
 `);
 return res.rows;
}

export async function recordBroadcastSend(
 params:{broadcastId:string;userId:string;status:'sent'|'failed';error?:string|null},
 client:DbClient=db,
){
 const error=params.error?params.error.slice(0,300):null;
 await client.insert(mailBroadcastLog).values({
  broadcastId:params.broadcastId,userId:params.userId,status:params.status,error,createdAt:new Date(),
 }).onConflictDoUpdate({
  target:[mailBroadcastLog.broadcastId,mailBroadcastLog.userId],
  set:{status:params.status,error,createdAt:new Date()},
 });
}

export async function finishBroadcast(
 id:string,
 counts:{sent:number;failed:number;total:number},
 client:DbClient=db,
){
 await client.update(mailBroadcasts)
  .set({status:'sent',sentCount:counts.sent,failedCount:counts.failed,total:counts.total,finishedAt:new Date()})
  .where(eq(mailBroadcasts.id,id));
}

/** Retry an earlier broadcast: its already-`sent` players are skipped. */
export async function broadcastCounts(broadcastId:string,client:DbClient=db){
 const res=await client.execute<{sent:number;failed:number}>(sql`
  select
   count(*) filter (where status = 'sent')::int as sent,
   count(*) filter (where status = 'failed')::int as failed
  from mail_broadcast_log where broadcast_id = ${broadcastId}
 `);
 return res.rows[0]??{sent:0,failed:0};
}

/* ---- Mail design template ---- */

export const TEMPLATE_KEY='default';

export async function getTemplate(client:DbClient=db):Promise<EmailTemplateRow|null>{
 const [row]=await client.select().from(emailTemplates).where(eq(emailTemplates.key,TEMPLATE_KEY)).limit(1);
 return row??null;
}

/** Returns the design row, seeding the shipped template on first use. */
export async function ensureTemplate(client:DbClient=db):Promise<EmailTemplateRow>{
 const existing=await getTemplate(client);
 if(existing)return existing;
 await client.insert(emailTemplates).values({key:TEMPLATE_KEY,html:DEFAULT_MAIL_HTML,css:DEFAULT_MAIL_CSS}).onConflictDoNothing();
 return (await getTemplate(client))!;
}

export async function saveTemplate(html:string,css:string,client:DbClient=db):Promise<EmailTemplateRow>{
 const now=new Date();
 const [row]=await client.insert(emailTemplates).values({key:TEMPLATE_KEY,html,css,updatedAt:now})
  .onConflictDoUpdate({target:emailTemplates.key,set:{html,css,updatedAt:now}})
  .returning();
 return row;
}

export async function resetTemplate(client:DbClient=db):Promise<EmailTemplateRow>{
 return saveTemplate(DEFAULT_MAIL_HTML,DEFAULT_MAIL_CSS,client);
}
