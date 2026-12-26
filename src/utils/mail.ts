/**
 * Daily digest email: the settings shared by the Vault UI, the owner API and the
 * morning cron. The design is an editable HTML/CSS template; the owner picks the
 * words, the send time and which player stats appear.
 */

import {DAILY_QUESTION_COUNT} from './daily';

/** Which stat blocks go inside the email. */
export interface EmailBlocks{
 yesterday:boolean;
 bestScore:boolean;
 totalScore:boolean;
 accuracy:boolean;
 streak:boolean;
 rank:boolean;
 dailyTheme:boolean;
}

export const EMAIL_BLOCK_INFO:[keyof EmailBlocks,string,string][]=[
 ['yesterday','Yesterday','Score, rots played and accuracy from yesterday'],
 ['bestScore','Best score','Their highest single rot so far'],
 ['totalScore','Total score','Lifetime points'],
 ['accuracy','Accuracy','Share of answers that were correct'],
 ['streak','Best streak','Longest run of correct answers'],
 ['rank','All-time rank','Where they sit on the leaderboard'],
 ['dailyTheme','Today\'s daily challenge','The theme and the one-attempt rule'],
];

export const DEFAULT_EMAIL_BLOCKS:EmailBlocks={
 yesterday:true,bestScore:true,totalScore:true,accuracy:true,streak:true,rank:true,dailyTheme:true,
};

export const EMAIL_SUBJECT_MIN=3;
export const EMAIL_SUBJECT_MAX=140;
export const EMAIL_HEADLINE_MIN=3;
export const EMAIL_HEADLINE_MAX=90;
export const EMAIL_MESSAGE_MAX=400;
export const EMAIL_CTA_MIN=2;
export const EMAIL_CTA_MAX=40;
export const EMAIL_URL_MAX=300;

export interface DailyEmailSettings{
 enabled:boolean;
 /** Server local hour (0-23) and minute (0-59) of the morning send. */
 sendHour:number;
 sendMinute:number;
 subject:string;
 headline:string;
 message:string;
 ctaLabel:string;
 /** Where the button points (the game's home page). */
 appUrl:string;
 blocks:EmailBlocks;
 lastSentOn:string|null;
 lastSentAt:string|null;
 lastSentCount:number|null;
 updatedAt:string|null;
}

export const DEFAULT_DAILY_EMAIL:Omit<DailyEmailSettings,'lastSentOn'|'lastSentAt'|'lastSentCount'|'updatedAt'>={
 enabled:false,
 sendHour:8,
 sendMinute:0,
 subject:'Your daily BrainRot is waiting',
 headline:'Seven questions. Five seconds each.',
 message:'One quick rot today keeps your brain sharp. Same questions for everyone — beat the clock and climb the board.',
 ctaLabel:"Play today's rot",
 appUrl:'http://localhost:3000',
 blocks:DEFAULT_EMAIL_BLOCKS,
};

export function emailTimeLabel(hour:number,minute:number){
 return `${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`;
}

/** Validates an http(s) URL for the email button and the test send. */
export function isHttpUrl(value:string){
 try{
  const url=new URL(value);
  return url.protocol==='http:'||url.protocol==='https:';
 }catch{return false}
}

/**
 * A one-off broadcast the owner writes and sends manually. It reuses the fixed
 * layout; `includeTheme` adds the today's-daily-challenge card.
 */
export interface BroadcastInput{
 subject:string;
 headline:string;
 message:string;
 ctaLabel:string;
 appUrl:string;
 includeTheme:boolean;
}

export const DEFAULT_BROADCAST:BroadcastInput={
 subject:'A quick word from BrainRot',
 headline:'Something new for you',
 message:'We have news to share. Tap below to jump back in.',
 ctaLabel:'Open BrainRot',
 appUrl:'http://localhost:3000',
 includeTheme:false,
};

/** A row in the "recent broadcasts" list. */
export interface BroadcastSummary{
 id:string;
 subject:string;
 headline:string;
 status:'sending'|'sent'|'failed';
 sentCount:number;
 failedCount:number;
 total:number;
 createdAt:string;
 finishedAt:string|null;
}

/* ------------------------------------------------------------------ *
 * Mail design: a shared HTML/CSS template with {{placeholders}}.
 * The same render helpers run on the server (real mail) and in the
 * browser (live preview), so what the owner sees is what gets sent.
 * ------------------------------------------------------------------ */

/** Numbers the design can print, with safe defaults for a preview. */
export interface MailFigures{
 totalScore:number;
 bestScore:number;
 gamesPlayed:number;
 correctAnswers:number;
 questionsAnswered:number;
 bestStreak:number;
 rank:number;
 yesterday:{score:number;gamesPlayed:number;correctAnswers:number;questionsAnswered:number};
}

export const SAMPLE_FIGURES:MailFigures={
 totalScore:41500,bestScore:9000,gamesPlayed:38,correctAnswers:201,questionsAnswered:266,bestStreak:7,rank:12,
 yesterday:{score:4800,gamesPlayed:3,correctAnswers:17,questionsAnswered:21},
};

/** The words every mail carries, with the stat-block switches. */
export interface MailContent{
 subject:string;
 headline:string;
 message:string;
 ctaLabel:string;
 appUrl:string;
 blocks:EmailBlocks;
}

export interface MailTemplate{
 html:string;
 css:string;
 updatedAt:string|null;
}

export const TEMPLATE_HTML_MAX=40000;
export const TEMPLATE_CSS_MAX=20000;

/** Placeholders the template may use; shown in the Vault as a cheat sheet. */
export const TEMPLATE_PLACEHOLDERS:[string,string][]=[
 ['{{name}}','Player name (their username, or “there”)'],
 ['{{headline}}','Headline'],
 ['{{message}}','Motivation / message text'],
 ['{{ctaLabel}}','Button label'],
 ['{{appUrl}}','Button link (the game home)'],
 ['{{dayLabel}}','Weekday, e.g. Saturday'],
 ['{{dateLabel}}','Short date, e.g. 26 Dec'],
 ['{{subject}}','Subject line'],
 ['{{stats}}','The stat rows (empty when every block is off)'],
 ['{{theme}}','Today’s daily challenge card (empty when the block is off)'],
 ['{{unsubscribe}}','The opt-out link (added automatically if you leave it out)'],
 ['{{css}}','Where the CSS box below is placed'],
];

export function escapeHtml(value:string){
 return value
  .replace(/&/g,'&amp;')
  .replace(/</g,'&lt;')
  .replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;');
}

export function formatScore(value:number){
 return value.toLocaleString('en-US');
}

function pct(correct:number,answered:number){
 return answered>0?Math.round(correct/answered*100):0;
}

function statRow(label:string,value:string,note:string){
 return`<tr>
   <td style="padding:9px 0;border-bottom:1px solid #E6E1D5;font-size:13px;font-weight:700;color:#5B5C53;vertical-align:top">${escapeHtml(label)}</td>
   <td style="padding:9px 0;border-bottom:1px solid #E6E1D5;font-size:17px;font-weight:800;color:#24251F;text-align:right;vertical-align:top">${escapeHtml(value)}${note?`<span style="display:block;font-size:12px;font-weight:600;color:#7C7D72">${escapeHtml(note)}</span>`:''}</td>
  </tr>`;
}

/** The stat table fragment for the ticked blocks ('' when nothing is on). */
export function mailStatsHtml(blocks:EmailBlocks,figures:MailFigures):string{
 const rows:string[]=[];
 if(blocks.yesterday){
  const y=figures.yesterday;
  rows.push(y.gamesPlayed>0
   ?statRow('Yesterday',formatScore(y.score),`${y.gamesPlayed} rot${y.gamesPlayed===1?'':'s'} · ${pct(y.correctAnswers,y.questionsAnswered)}% accuracy`)
   :statRow('Yesterday','No rots','Today is a clean start'));
 }
 if(blocks.bestScore)rows.push(statRow('Best rot',formatScore(figures.bestScore),figures.gamesPlayed>0?'your highest score so far':'play one to set it'));
 if(blocks.totalScore)rows.push(statRow('Total score',formatScore(figures.totalScore),`${figures.gamesPlayed} rot${figures.gamesPlayed===1?'':'s'} played`));
 if(blocks.accuracy)rows.push(statRow('Accuracy',`${pct(figures.correctAnswers,figures.questionsAnswered)}%`,`${formatScore(figures.correctAnswers)} of ${formatScore(figures.questionsAnswered)} answers`));
 if(blocks.streak)rows.push(statRow('Best streak',`${figures.bestStreak}`,'correct answers in a row'));
 if(blocks.rank)rows.push(statRow('All-time rank',`#${figures.rank}`,'on the leaderboard'));
 if(rows.length===0)return '';
 return`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;border-collapse:collapse">${rows.join('')}</table>`;
}

/** Today's-daily-challenge card (a "not set yet" note when the theme is missing). */
export function mailThemeHtml(theme:string|null,days=DAILY_QUESTION_COUNT):string{
 if(theme){
  return`<div style="margin-top:18px;padding:14px 16px;background:#C7F36B;border:2px solid #24251F;border-radius:18px">
      <p style="margin:0;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#24251F">Today's daily challenge</p>
      <p style="margin:4px 0 0;font-size:20px;font-weight:800;line-height:1.2;color:#24251F">${escapeHtml(theme)}</p>
      <p style="margin:4px 0 0;font-size:13px;font-weight:700;color:#3F4038">${days} questions · one attempt · resets at midnight</p>
     </div>`;
 }
 return`<div style="margin-top:18px;padding:14px 16px;background:#F5F0E6;border:2px dashed #24251F;border-radius:18px">
      <p style="margin:0;font-size:13px;font-weight:700;color:#3F4038">Today's daily challenge isn't set yet — a normal rot still counts.</p>
     </div>`;
}

/**
 * Fills a template. `{{key}}` becomes the matching value (missing keys empty).
 * When the template has no `{{css}}`, the CSS is dropped into `<head>` (or the
 * top) so plain HTML templates still pick up the styles.
 */
export function applyMailTemplate(html:string,css:string,vars:Record<string,string>):string{
 const usesCss=html.includes('{{css}}');
 let out=html.replace(/\{\{(\w+)\}\}/g,(_,key:string)=>key==='css'?css:(vars[key]??''));
 if(!usesCss&&css.trim()){
  const style=`<style>${css}</style>`;
  out=out.includes('</head>')?out.replace('</head>',`${style}</head>`):style+out;
 }
 return out;
}

/**
 * Removes the bits that break mail clients or look like a phishing attempt.
 * The owner is trusted, but stored HTML still goes out to every player.
 */
export function sanitizeMailHtml(html:string){
 return html
  .replace(/<\s*(script|iframe|object|embed|link|base|form)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,'')
  .replace(/<\s*(script|iframe|object|embed|link|base|form)\b[^>]*\/?>/gi,'')
  .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'')
  .replace(/javascript:/gi,'');
}

export interface MailRenderOptions{
 name:string;
 figures:MailFigures;
 theme:string|null;
 dayLabel:string;
 dateLabel:string;
 /** The signed opt-out link for this player. */
 unsubscribeUrl:string;
}

/** The opt-out footer, used for `{{unsubscribe}}` and appended when it is missing. */
export function unsubscribeFooterHtml(url:string){
 if(!url)return '';
 return`<p style="margin:14px 4px 0;font-size:12px;line-height:1.5;color:#7C7D72">
   You're getting this email because you have a BrainRot account.
   <a href="${escapeHtml(url)}" style="color:#7C7D72;text-decoration:underline">Unsubscribe</a> and we'll stop the daily mail.
  </p>`;
}

/** Puts the footer just before `</body>`, or at the end when there is none. */
function appendUnsubscribeFooter(html:string,footer:string){
 if(!footer)return html;
 const lower=html.toLowerCase();
 const at=lower.lastIndexOf('</body>');
 return at>=0?`${html.slice(0,at)}${footer}\n${html.slice(at)}`:`${html}\n${footer}`;
}

/** Renders the subject (with `{name}`) and the HTML for one player. */
export function renderMail(template:MailTemplate,content:MailContent,opts:MailRenderOptions):{subject:string;html:string}{
 const subject=content.subject.replace(/\{name\}/g,opts.name);
 const vars:Record<string,string>={
  name:escapeHtml(opts.name),
  subject:escapeHtml(subject),
  headline:escapeHtml(content.headline),
  message:escapeHtml(content.message),
  ctaLabel:escapeHtml(content.ctaLabel),
  appUrl:escapeHtml(content.appUrl),
  dayLabel:escapeHtml(opts.dayLabel),
  dateLabel:escapeHtml(opts.dateLabel),
  stats:mailStatsHtml(content.blocks,opts.figures),
  theme:content.blocks.dailyTheme?mailThemeHtml(opts.theme):'',
  unsubscribe:unsubscribeFooterHtml(opts.unsubscribeUrl),
 };
 const usesUnsub=template.html.includes('{{unsubscribe}}');
 let html=applyMailTemplate(template.html,template.css,vars);
 // Every mail must carry an opt-out, even if the owner forgot the placeholder.
 if(!usesUnsub)html=appendUnsubscribeFooter(html,vars.unsubscribe);
 return{subject,html};
}

/** The plain-text fallback, built from the same words (no template needed). */
export function renderMailText(content:MailContent,opts:MailRenderOptions):string{
 const lines=[
  `Hi ${opts.name},`,
  '',
  content.headline,
  ...(content.message?['',content.message]:[]),
  '',
  ...textStats(content.blocks,opts.figures),
  ...(content.blocks.dailyTheme&&opts.theme?['',`Today's daily challenge: ${opts.theme} — one attempt.`]:[]),
  '',
  `${content.ctaLabel}: ${content.appUrl}`,
  ...(opts.unsubscribeUrl?['',`Unsubscribe from the daily mail: ${opts.unsubscribeUrl}`]:[]),
 ];
 return lines.join('\n');
}

function textStats(blocks:EmailBlocks,figures:MailFigures):string[]{
 const lines:string[]=[];
 if(blocks.yesterday){
  const y=figures.yesterday;
  lines.push(y.gamesPlayed>0
   ?`Yesterday: ${formatScore(y.score)} points in ${y.gamesPlayed} rot${y.gamesPlayed===1?'':'s'} (${pct(y.correctAnswers,y.questionsAnswered)}% accuracy)`
   :'Yesterday: no rots — today is a clean start');
 }
 if(blocks.bestScore)lines.push(`Best rot: ${formatScore(figures.bestScore)}`);
 if(blocks.totalScore)lines.push(`Total score: ${formatScore(figures.totalScore)}`);
 if(blocks.accuracy)lines.push(`Accuracy: ${pct(figures.correctAnswers,figures.questionsAnswered)}%`);
 if(blocks.streak)lines.push(`Best streak: ${figures.bestStreak}`);
 if(blocks.rank)lines.push(`All-time rank: #${figures.rank}`);
 return lines;
}

/** The shipped design; the Vault can edit or reset back to it. */
export const DEFAULT_MAIL_HTML=`<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>{{css}}</style>
</head>
<body style="margin:0;padding:28px 14px;background:#F5F0E6;font-family:Arial,Helvetica,sans-serif;color:#24251F">
 <div style="max-width:520px;margin:0 auto">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
   <td style="font-size:22px;font-weight:800;letter-spacing:-.4px">BrainRot <span style="color:#FF795E">Rapid Fire</span></td>
   <td style="text-align:right;font-size:12px;font-weight:700;color:#7C7D72">{{dayLabel}}, {{dateLabel}}</td>
  </tr></table>
  <div style="margin-top:14px;background:#FFFFFF;border:2px solid #24251F;border-radius:24px;padding:22px">
   <p style="margin:0;font-size:15px;font-weight:700;color:#5B5C53">Hi {{name}},</p>
   <p style="margin:8px 0 0;font-size:26px;font-weight:800;line-height:1.15;letter-spacing:-.4px">{{headline}}</p>
   <p style="margin:10px 0 0;font-size:15px;line-height:1.55;color:#3F4038">{{message}}</p>
   {{stats}}
   {{theme}}
   <div style="margin-top:22px">
    <a href="{{appUrl}}" style="display:inline-block;background:#24251F;color:#F5F0E6;border:2px solid #24251F;border-radius:999px;padding:12px 24px;font-size:15px;font-weight:800;text-decoration:none">{{ctaLabel}} &rarr;</a>
   </div>
  </div>
  {{unsubscribe}}
 </div>
</body>
</html>`;

export const DEFAULT_MAIL_CSS=`/* Extra styles for the mail. They are dropped wherever {{css}} sits,
   or into <head> if the template has no {{css}} placeholder. */
a{ text-decoration:none; }
`;

