import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {Code2,FlaskConical,Megaphone,RefreshCw,RotateCcw,Save,Send,Sunrise} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {EmailCampaignInput,VaultBroadcastInput,VaultEmailCampaign} from '../../services/vault';
import {
 DEFAULT_BROADCAST,DEFAULT_EMAIL_BLOCKS,EMAIL_BLOCK_INFO,EMAIL_CTA_MAX,EMAIL_HEADLINE_MAX,EMAIL_MESSAGE_MAX,EMAIL_SUBJECT_MAX,
 SAMPLE_FIGURES,TEMPLATE_CSS_MAX,TEMPLATE_HTML_MAX,TEMPLATE_PLACEHOLDERS,emailTimeLabel,renderMail,
} from '../../utils/mail';
import type {BroadcastSummary,EmailBlocks,MailContent} from '../../utils/mail';
import {Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,errText,fmtDate,inputCls,isAuthError,labelCls} from './shared';

/** A sample theme so the preview shows the daily-challenge card when it is on. */
const SAMPLE_THEME='Name the planet';

function previewDayLabel(){
 return new Date().toLocaleDateString(undefined,{weekday:'long'});
}
function previewDateLabel(){
 return new Date().toLocaleDateString(undefined,{day:'numeric',month:'short'});
}

function toDraft(settings:EmailCampaignInput):EmailCampaignInput{
 return{
  enabled:settings.enabled,
  sendHour:settings.sendHour,
  sendMinute:settings.sendMinute,
  subject:settings.subject,
  headline:settings.headline,
  message:settings.message,
  ctaLabel:settings.ctaLabel,
  appUrl:settings.appUrl,
  blocks:{...DEFAULT_EMAIL_BLOCKS,...settings.blocks},
 };
}

function previewHtml(html:string,css:string,content:MailContent){
 return renderMail({html,css,updatedAt:null},content,{
  name:'Tushar',figures:SAMPLE_FIGURES,
  theme:content.blocks.dailyTheme?SAMPLE_THEME:null,
  dayLabel:previewDayLabel(),dateLabel:previewDateLabel(),
  unsubscribeUrl:'#unsubscribe',
 }).html;
}

function MailPreview({html,label}:{html:string;label:string}){
 return(
  <div className="overflow-hidden rounded-2xl border-2 border-ink/15 bg-white">
   <iframe
    title={label}
    sandbox=""
    srcDoc={html}
    className="block h-[560px] w-full border-0"
   />
  </div>
 );
}

/**
 * Morning digest email: the owner writes the words, picks the send time and
 * ticks the stat blocks. The design below is shared with broadcasts; the
 * preview renders the same HTML/CSS that will actually be sent.
 */
export default function MailSection({onExpired}:{onExpired:()=>void}){
 const [campaign,setCampaign]=useState<VaultEmailCampaign|null>(null);
 const [draft,setDraft]=useState<EmailCampaignInput|null>(null);
 const [design,setDesign]=useState<{html:string;css:string}|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(true);
 const [saving,setSaving]=useState(false);
 const [testing,setTesting]=useState(false);
 const [sending,setSending]=useState(false);
 const [confirmSend,setConfirmSend]=useState(false);
 const confirmTimer=useRef<ReturnType<typeof setTimeout>|null>(null);

 const load=useCallback(async(quiet=false)=>{
  if(!quiet)setBusy(true);
  setError(null);
  try{
   const data=await vaultApi.emailCampaign();
   setCampaign(data);
   setDraft(toDraft(data.settings));
   setDesign({html:data.template.html,css:data.template.css});
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{ if(!quiet)setBusy(false) }
 },[onExpired]);

 /** Reload without the loading screen, so child panels keep their notices. */
 const refresh=useCallback(()=>load(true),[load]);
 const designSaved=useCallback((template:VaultEmailCampaign['template'])=>{
  setCampaign(prev=>prev?{...prev,template}:prev);
 },[]);

 useEffect(()=>{void load()},[load]);
 useEffect(()=>()=>{if(confirmTimer.current)clearTimeout(confirmTimer.current)},[]);

 const update=<K extends keyof EmailCampaignInput>(key:K,value:EmailCampaignInput[K])=>{
  setDraft(prev=>prev?{...prev,[key]:value}:prev);
  setNotice(null);
 };

 const toggleBlock=(key:keyof EmailBlocks)=>{
  setDraft(prev=>prev?{...prev,blocks:{...prev.blocks,[key]:!prev.blocks[key]}}:prev);
  setNotice(null);
 };

 const timeValue=draft?emailTimeLabel(draft.sendHour,draft.sendMinute):'08:00';
 const setTime=(value:string)=>{
  const [hour,minute]=value.split(':').map(Number);
  if(!Number.isInteger(hour)||!Number.isInteger(minute))return;
  setDraft(prev=>prev?{...prev,sendHour:hour,sendMinute:minute}:prev);
  setNotice(null);
 };

 const save=async(e:FormEvent)=>{
  e.preventDefault();
  if(!draft)return;
  setSaving(true);setError(null);setNotice(null);
  try{
   const data=await vaultApi.saveEmailCampaign({
    ...draft,
    subject:draft.subject.trim(),
    headline:draft.headline.trim(),
    message:draft.message.trim(),
    ctaLabel:draft.ctaLabel.trim(),
    appUrl:draft.appUrl.trim(),
   });
   setCampaign(data);setDraft(toDraft(data.settings));
   setNotice(data.settings.enabled
    ?`Saved. The digest goes out every day at ${emailTimeLabel(data.settings.sendHour,data.settings.sendMinute)}.`
    :'Saved. The daily email is switched off, so nothing will be sent.');
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setSaving(false)}
 };

 const sendTest=async()=>{
  setTesting(true);setError(null);setNotice(null);
  try{
   const result=await vaultApi.sendEmailCampaignTest();
   setNotice(`Test mail sent to ${result.to}. Check that inbox (and spam).`);
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setTesting(false)}
 };

 const sendNow=async()=>{
  if(!confirmSend){
   setConfirmSend(true);
   if(confirmTimer.current)clearTimeout(confirmTimer.current);
   confirmTimer.current=setTimeout(()=>setConfirmSend(false),4000);
   return;
  }
  if(confirmTimer.current)clearTimeout(confirmTimer.current);
  setConfirmSend(false);
  setSending(true);setError(null);setNotice(null);
  try{
   const result=await vaultApi.sendEmailCampaignNow();
   setNotice(`Sent ${result.sent} of ${result.total}${result.failed>0?` — ${result.failed} failed and can be retried`:''}.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{
   setSending(false);
  }
 };

 const log=useMemo(()=>campaign?.log??[],[campaign]);

 const previewContent:MailContent=draft?{
  subject:draft.subject,headline:draft.headline,message:draft.message,
  ctaLabel:draft.ctaLabel,appUrl:draft.appUrl,blocks:draft.blocks,
 }:{
  subject:'',headline:'',message:'',ctaLabel:'',appUrl:'',blocks:DEFAULT_EMAIL_BLOCKS,
 };

 if(busy){
  return <Panel><p className="font-bold text-ink/60">Loading the email campaign…</p></Panel>;
 }
 if(!draft||!design){
  return(
   <Panel>
    <ErrorNote message={error??'Could not load the email settings.'}/>
    <MiniBtn className="mt-3" onClick={()=>void load()}>Try again</MiniBtn>
   </Panel>
  );
 }

 const providerLabel=campaign?.provider==='resend'?'Resend':campaign?.provider==='smtp'?'SMTP':'Not configured';

 return(
  <>
  <div className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
   <div className="space-y-5">
    <Panel>
     <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
       <h2 className="flex items-center gap-2 font-display text-2xl font-black tracking-tight"><Sunrise size={22}/> Morning email</h2>
       <p className="mt-1 text-sm font-bold text-ink/60">A daily digest at {emailTimeLabel(draft.sendHour,draft.sendMinute)} with their stats and a nudge to play.</p>
      </div>
      <div className="flex flex-wrap gap-2">
       <Chip tone={draft.enabled?'lime':'plain'}>{draft.enabled?'Sending daily':'Off'}</Chip>
       <Chip tone={campaign?.provider==='none'?'coral':'plain'}>{providerLabel}</Chip>
      </div>
     </div>
     <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      <div className="rounded-2xl bg-cream px-3 py-2"><dt className="font-bold text-ink/55">Recipients</dt><dd className="font-display text-xl font-black">{campaign?.recipients??0}</dd></div>
      <div className="rounded-2xl bg-cream px-3 py-2"><dt className="font-bold text-ink/55">Sent today</dt><dd className="font-display text-xl font-black">{campaign?.sentToday??0}</dd></div>
      <div className="rounded-2xl bg-cream px-3 py-2"><dt className="font-bold text-ink/55">Failed today</dt><dd className="font-display text-xl font-black">{campaign?.failedToday??0}</dd></div>
      <div className="rounded-2xl bg-cream px-3 py-2"><dt className="font-bold text-ink/55">Last run</dt><dd className="font-display text-sm font-black">{campaign?.settings.lastSentAt?fmtDate(campaign.settings.lastSentAt):'—'}</dd></div>
     </dl>
     {campaign?.provider==='none'&&(
      <p className="mt-4 rounded-2xl bg-coral/25 px-4 py-3 text-sm font-bold">
       No email provider on this server yet. Add <code>RESEND_API_KEY</code> or the SMTP settings, then test the mail.
      </p>
     )}
    </Panel>

    <Panel>
     <form onSubmit={save} noValidate className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink/15 px-4 py-3">
       <div>
        <p className="font-display text-lg font-black">Send every morning</p>
        <p className="text-sm font-bold text-ink/55">Off keeps the words saved but sends nothing.</p>
       </div>
       <button
        type="button"
        role="switch"
        aria-label="Send daily digest"
        aria-checked={draft.enabled}
        onClick={()=>update('enabled',!draft.enabled)}
        className={`min-h-10 cursor-pointer rounded-full border-2 border-ink px-4 py-1.5 font-display text-sm font-extrabold shadow-[0_4px_0_var(--c-ink)] transition active:translate-y-0.5 active:shadow-[0_1px_0_var(--c-ink)] ${draft.enabled?'bg-lime text-night':'bg-white text-ink'}`}
       >
        {draft.enabled?'On':'Off'}
       </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
       <div>
        <label htmlFor="mail-time" className={labelCls}>Send time</label>
        <input id="mail-time" type="time" value={timeValue} onChange={e=>setTime(e.target.value)} className={inputCls}/>
        <p className="mt-1 text-xs font-bold text-ink/50">Server clock</p>
       </div>
       <div>
        <label htmlFor="mail-subject" className={labelCls}>Subject</label>
        <input id="mail-subject" value={draft.subject} maxLength={EMAIL_SUBJECT_MAX} onChange={e=>update('subject',e.target.value)} className={inputCls}/>
       </div>
      </div>

      <div>
       <label htmlFor="mail-headline" className={labelCls}>Headline</label>
       <input id="mail-headline" value={draft.headline} maxLength={EMAIL_HEADLINE_MAX} onChange={e=>update('headline',e.target.value)} className={inputCls}/>
      </div>

      <div>
       <label htmlFor="mail-message" className={labelCls}>Motivation line <span className="font-normal text-ink/50">({draft.message.length}/{EMAIL_MESSAGE_MAX})</span></label>
       <textarea id="mail-message" value={draft.message} maxLength={EMAIL_MESSAGE_MAX} rows={3} onChange={e=>update('message',e.target.value)} className={`${inputCls} resize-y`}/>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
       <div>
        <label htmlFor="mail-cta" className={labelCls}>Button label</label>
        <input id="mail-cta" value={draft.ctaLabel} maxLength={EMAIL_CTA_MAX} onChange={e=>update('ctaLabel',e.target.value)} className={inputCls}/>
       </div>
       <div>
        <label htmlFor="mail-url" className={labelCls}>Button link</label>
        <input id="mail-url" value={draft.appUrl} inputMode="url" spellCheck={false} onChange={e=>update('appUrl',e.target.value)} className={inputCls}/>
       </div>
      </div>

      <fieldset>
       <legend className={labelCls}>What goes in the mail</legend>
       <div className="mt-1 flex flex-wrap gap-2">
        {EMAIL_BLOCK_INFO.map(([key,label,hint])=>(
         <button
          key={key}
          type="button"
          aria-pressed={draft.blocks[key]}
          title={hint}
          onClick={()=>toggleBlock(key)}
          className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1.5 text-sm font-extrabold transition ${draft.blocks[key]?'bg-ink text-cream':'bg-white text-ink/70'}`}
         >
          <span aria-hidden>{draft.blocks[key]?'✓':'+'} </span>{label}
         </button>
        ))}
       </div>
      </fieldset>

      <ErrorNote message={error}/>
      <OkNote message={notice}/>

      <div className="flex flex-wrap gap-2">
       <MiniBtn tone="lime" type="submit" disabled={saving}><Save size={15}/>{saving?'Saving…':'Save settings'}</MiniBtn>
       <MiniBtn disabled={testing} onClick={()=>void sendTest()}><FlaskConical size={15}/>{testing?'Sending…':'Send test to me'}</MiniBtn>
       <MiniBtn tone={confirmSend?'coral':'white'} disabled={sending||campaign?.provider==='none'} onClick={()=>void sendNow()}>
        <Send size={15}/>{sending?'Sending…':confirmSend?'Tap again to send now':'Send now to everyone'}
       </MiniBtn>
      </div>
      <p className="text-xs font-bold leading-relaxed text-ink/50">
       “Send now” only mails players who have not had today&apos;s digest yet, so it doubles as a retry for failed addresses.
      </p>
     </form>
    </Panel>
   </div>

   <Panel>
    <h3 className="font-display text-xl font-black tracking-tight">Recent sends</h3>
    {log.length===0
     ?<div className="mt-3"><Empty>Nothing sent yet.</Empty></div>
     :(
      <ul className="mt-3 space-y-2">
       {log.map(item=>(
        <li key={item.id} className="rounded-2xl border-2 border-ink/10 px-3 py-2 text-sm">
         <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">{item.username??item.email}</span>
          <Chip tone={item.status==='sent'?'lime':'coral'}>{item.status}</Chip>
         </div>
         <p className="mt-0.5 text-xs font-bold text-ink/50">{fmtDate(item.createdAt)}{item.error?` · ${item.error}`:''}</p>
        </li>
       ))}
      </ul>
     )}
   </Panel>
  </div>

  <div className="mt-5">
   <MailDesignPanel
    design={design}
    onChange={setDesign}
    onSaved={designSaved}
    campaign={campaign}
    previewContent={previewContent}
    onExpired={onExpired}
   />
  </div>

  <div className="mt-5">
   <BroadcastPanel campaign={campaign} onRefresh={refresh} onExpired={onExpired}/>
  </div>
  </>
 );
}

/* ---- Shared HTML/CSS design, edited live with a matching preview ---- */

function MailDesignPanel({design,onChange,onSaved,campaign,previewContent,onExpired}:{
 design:{html:string;css:string};
 onChange:(next:{html:string;css:string})=>void;
 onSaved:(template:VaultEmailCampaign['template'])=>void;
 campaign:VaultEmailCampaign|null;
 previewContent:MailContent;
 onExpired:()=>void;
}){
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [saving,setSaving]=useState(false);
 const [resetting,setResetting]=useState(false);

 const dirty=!campaign||design.html!==campaign.template.html||design.css!==campaign.template.css;
 const html=useMemo(()=>previewHtml(design.html,design.css,previewContent),[design,previewContent]);

 const save=async()=>{
  setSaving(true);setError(null);setNotice(null);
  try{
   const res=await vaultApi.saveMailDesign(design);
   onChange({html:res.template.html,css:res.template.css});
   onSaved(res.template);
   setNotice('Design saved. New mails use it right away.');
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setSaving(false)}
 };

 const reset=async()=>{
  setResetting(true);setError(null);setNotice(null);
  try{
   const res=await vaultApi.resetMailDesign();
   onChange({html:res.template.html,css:res.template.css});
   onSaved(res.template);
   setNotice('Back to the shipped design.');
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setResetting(false)}
 };

 return(
  <div className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
   <Panel>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="flex items-center gap-2 font-display text-2xl font-black tracking-tight"><Code2 size={22}/> Mail design</h2>
      <p className="mt-1 text-sm font-bold text-ink/60">Edit the HTML and CSS once — the daily digest and every broadcast use it.</p>
     </div>
     <Chip tone={dirty?'coral':'lime'}>{dirty?'Unsaved changes':'Saved'}</Chip>
    </div>

    <div className="mt-4 space-y-4">
     <div>
      <label htmlFor="design-html" className={labelCls}>HTML template <span className="font-normal text-ink/50">({design.html.length}/{TEMPLATE_HTML_MAX})</span></label>
      <textarea
       id="design-html"
       value={design.html}
       maxLength={TEMPLATE_HTML_MAX}
       rows={14}
       spellCheck={false}
       onChange={e=>{onChange({...design,html:e.target.value});setNotice(null)}}
       className={`${inputCls} resize-y font-mono text-xs leading-relaxed`}
      />
     </div>
     <div>
      <label htmlFor="design-css" className={labelCls}>CSS <span className="font-normal text-ink/50">({design.css.length}/{TEMPLATE_CSS_MAX})</span></label>
      <textarea
       id="design-css"
       value={design.css}
       maxLength={TEMPLATE_CSS_MAX}
       rows={5}
       spellCheck={false}
       onChange={e=>{onChange({...design,css:e.target.value});setNotice(null)}}
       className={`${inputCls} resize-y font-mono text-xs leading-relaxed`}
      />
     </div>

     <div className="rounded-2xl border-2 border-ink/15 px-4 py-3">
      <p className="font-display text-sm font-black uppercase tracking-[.08em] text-ink/60">Placeholders</p>
      <ul className="mt-2 grid gap-1 text-xs font-bold text-ink/60 sm:grid-cols-2">
       {TEMPLATE_PLACEHOLDERS.map(([token,hint])=>(
        <li key={token}><code className="rounded bg-cream px-1.5 py-0.5 font-mono text-ink">{token}</code> {hint}</li>
       ))}
      </ul>
      <p className="mt-2 text-xs font-bold leading-relaxed text-ink/45">
       Scripts and inline handlers are stripped on save. Subject uses <code className="font-mono">{'{name}'}</code> for the player name.
      </p>
     </div>

     <ErrorNote message={error}/>
     <OkNote message={notice}/>

     <div className="flex flex-wrap gap-2">
      <MiniBtn tone="lime" disabled={saving||!dirty} onClick={()=>void save()}><Save size={15}/>{saving?'Saving…':'Save design'}</MiniBtn>
      <MiniBtn disabled={resetting} onClick={()=>void reset()}><RotateCcw size={15}/>{resetting?'Resetting…':'Reset to default'}</MiniBtn>
     </div>
    </div>
   </Panel>

   <Panel tone="night">
    <p className="font-display text-sm font-extrabold uppercase tracking-[.12em] text-lime">Live preview</p>
    <p className="mt-1 text-xs font-bold text-cream/60">Sample numbers and words — what you see is the HTML that gets sent.</p>
    <div className="mt-3">
     <MailPreview html={html} label="Mail design preview"/>
    </div>
   </Panel>
  </div>
 );
}

/* ---- One-off broadcast: write a custom mail and fire it at everyone ---- */

function broadcastToDraft():VaultBroadcastInput{
 return{...DEFAULT_BROADCAST,appUrl:typeof window==='undefined'?'':window.location.origin};
}

function BroadcastPanel({campaign,onRefresh,onExpired}:{
 campaign:VaultEmailCampaign|null;
 onRefresh:()=>Promise<void>;
 onExpired:()=>void;
}){
 const [draft,setDraft]=useState<VaultBroadcastInput>(broadcastToDraft);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [testing,setTesting]=useState(false);
 const [sending,setSending]=useState(false);
 const [confirmSend,setConfirmSend]=useState(false);
 const [retrying,setRetrying]=useState<string|null>(null);
 const confirmTimer=useRef<ReturnType<typeof setTimeout>|null>(null);

 useEffect(()=>()=>{if(confirmTimer.current)clearTimeout(confirmTimer.current)},[]);

 const update=<K extends keyof VaultBroadcastInput>(key:K,value:VaultBroadcastInput[K])=>{
  setDraft(prev=>({...prev,[key]:value}));
  setNotice(null);
 };

 const broadcasts=useMemo(()=>campaign?.broadcasts??[],[campaign]);
 const providerOff=campaign?.provider==='none';

 const sendTest=async(e:FormEvent)=>{
  e.preventDefault();
  setTesting(true);setError(null);setNotice(null);
  try{
   const result=await vaultApi.sendBroadcastTest(draft);
   setNotice(`Test broadcast sent to ${result.to}. Check that inbox (and spam).`);
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setTesting(false)}
 };

 const send=async()=>{
  if(!confirmSend){
   setConfirmSend(true);
   if(confirmTimer.current)clearTimeout(confirmTimer.current);
   confirmTimer.current=setTimeout(()=>setConfirmSend(false),4000);
   return;
  }
  if(confirmTimer.current)clearTimeout(confirmTimer.current);
  setConfirmSend(false);
  setSending(true);setError(null);setNotice(null);
  try{
   const result=await vaultApi.sendBroadcast(draft);
   setNotice(`Broadcast sent: ${result.sent} delivered${result.failed>0?` — ${result.failed} failed (retry from the list)`:''}.`);
   await onRefresh();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setSending(false)}
 };

 const retry=async(id:string)=>{
  setRetrying(id);setError(null);setNotice(null);
  try{
   const result=await vaultApi.retryBroadcast(id);
   setNotice(`Retry done: ${result.sent} delivered, ${result.failed} still failing.`);
   await onRefresh();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setRetrying(null)}
 };

 return(
  <div className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
   <Panel>
    <h2 className="flex items-center gap-2 font-display text-2xl font-black tracking-tight"><Megaphone size={22}/> Custom message</h2>
    <p className="mt-1 text-sm font-bold text-ink/60">Write anything and send it to every player right now. This is separate from the daily digest.</p>
    <form onSubmit={sendTest} noValidate className="mt-4 space-y-4">
     <div>
      <label htmlFor="bc-subject" className={labelCls}>Subject</label>
      <input id="bc-subject" value={draft.subject} maxLength={EMAIL_SUBJECT_MAX} onChange={e=>update('subject',e.target.value)} className={inputCls}/>
     </div>
     <div>
      <label htmlFor="bc-headline" className={labelCls}>Headline</label>
      <input id="bc-headline" value={draft.headline} maxLength={EMAIL_HEADLINE_MAX} onChange={e=>update('headline',e.target.value)} className={inputCls}/>
     </div>
     <div>
      <label htmlFor="bc-message" className={labelCls}>Message <span className="font-normal text-ink/50">({draft.message.length}/{EMAIL_MESSAGE_MAX})</span></label>
      <textarea id="bc-message" value={draft.message} maxLength={EMAIL_MESSAGE_MAX} rows={4} onChange={e=>update('message',e.target.value)} className={`${inputCls} resize-y`}/>
     </div>
     <div className="grid gap-3 sm:grid-cols-2">
      <div>
       <label htmlFor="bc-cta" className={labelCls}>Button label</label>
       <input id="bc-cta" value={draft.ctaLabel} maxLength={EMAIL_CTA_MAX} onChange={e=>update('ctaLabel',e.target.value)} className={inputCls}/>
      </div>
      <div>
       <label htmlFor="bc-url" className={labelCls}>Button link</label>
       <input id="bc-url" value={draft.appUrl} inputMode="url" spellCheck={false} onChange={e=>update('appUrl',e.target.value)} className={inputCls}/>
      </div>
     </div>
     <button
      type="button"
      role="switch"
      aria-label="Include today's daily challenge card"
      aria-checked={draft.includeTheme}
      onClick={()=>update('includeTheme',!draft.includeTheme)}
      className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border-2 border-ink px-3.5 py-1.5 text-sm font-extrabold shadow-[0_4px_0_var(--c-ink)] transition active:translate-y-0.5 active:shadow-[0_1px_0_var(--c-ink)] ${draft.includeTheme?'bg-lime text-night':'bg-white text-ink'}`}
     >
      <span aria-hidden>{draft.includeTheme?'✓':'+'}</span> Add today&apos;s daily challenge card
     </button>

     <ErrorNote message={error}/>
     <OkNote message={notice}/>

     <div className="flex flex-wrap gap-2">
      <MiniBtn type="submit" disabled={testing}><FlaskConical size={15}/>{testing?'Sending…':'Send test to me'}</MiniBtn>
      <MiniBtn tone={confirmSend?'coral':'lime'} disabled={sending||providerOff} onClick={()=>void send()}>
       <Send size={15}/>{sending?'Sending…':confirmSend?'Tap again to send to all':`Send to all ${campaign?.recipients??''}`.trim()}
      </MiniBtn>
     </div>
     <p className="text-xs font-bold leading-relaxed text-ink/50">
      “Send to all” mails every player once; tap it again later to retry only the failures.
     </p>
    </form>
   </Panel>

   <Panel>
    <h3 className="font-display text-xl font-black tracking-tight">Recent broadcasts</h3>
    {broadcasts.length===0
     ?<div className="mt-3"><Empty>No broadcasts yet.</Empty></div>
     :(
      <ul className="mt-3 space-y-2">
       {broadcasts.map(item=>(
        <li key={item.id} className="rounded-2xl border-2 border-ink/10 px-3 py-2 text-sm">
         <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">{item.subject}</span>
          <Chip tone={item.status==='sent'?'lime':'coral'}>{item.status}</Chip>
         </div>
         <p className="mt-0.5 text-xs font-bold text-ink/50">
          {fmtDate(item.finishedAt??item.createdAt)} · {item.sentCount} sent · {item.failedCount} failed
         </p>
         {item.failedCount>0&&(
          <MiniBtn className="mt-2" disabled={retrying===item.id} onClick={()=>void retry(item.id)}>
           <RefreshCw size={14}/>{retrying===item.id?'Retrying…':`Retry ${item.failedCount} failed`}
          </MiniBtn>
         )}
        </li>
       ))}
      </ul>
     )}
   </Panel>
  </div>
 );
}
