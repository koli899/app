import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {Pencil,Plus,X} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultBadge,VaultBadgeInput,VaultRecentUnlock} from '../../services/vault';
import type {VaultError} from '../../services/vault';
import {
 Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,errText,fmt,fmtDate,inputCls,isAuthError,labelCls,
} from './shared';

const METRICS:[string,string][]=[
 ['games_played','Games played'],['highest_score','Highest score'],['accuracy','Accuracy (percent)'],
 ['best_streak','Best streak'],['perfect_sevens','Perfect sevens'],
];

const ID_RE=/^[a-z0-9_]{2,32}$/;

interface FormState{id:string;name:string;description:string;emoji:string;metric:string;threshold:string;minGames:string}
const BLANK:FormState={id:'',name:'',description:'',emoji:'',metric:'games_played',threshold:'1',minGames:'0'};

function FieldError({message}:{message?:string}){
 if(!message)return null;
 return <span role="alert" className="mt-1 inline-block rounded-lg bg-coral/25 px-2 py-1 text-sm font-bold">{message}</span>;
}

function ruleText(badge:Pick<VaultBadge,'metric'|'threshold'|'minGames'>){
 const label=METRICS.find(([value])=>value===badge.metric)?.[1]??badge.metric;
 const base=badge.metric==='accuracy'?`${label} at least ${badge.threshold}%`:`${label} at least ${fmt(badge.threshold)}`;
 return badge.minGames>0?`${base}, after ${fmt(badge.minGames)} games`:base;
}

/** Badge definitions (the unlock rules) plus the newest manual/earned unlocks. */
export default function BadgesSection({onExpired}:{onExpired:()=>void}){
 const [badges,setBadges]=useState<VaultBadge[]|null>(null);
 const [recent,setRecent]=useState<VaultRecentUnlock[]>([]);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [confirmId,setConfirmId]=useState<string|null>(null);
 const [confirmUnlock,setConfirmUnlock]=useState<string|null>(null);

 const [editorOpen,setEditorOpen]=useState(false);
 const [editingId,setEditingId]=useState<string|null>(null);
 const [form,setForm]=useState<FormState>(BLANK);
 const [errors,setErrors]=useState<Record<string,string>>({});
 const [formError,setFormError]=useState<string|null>(null);
 const [saving,setSaving]=useState(false);
 const editorRef=useRef<HTMLDivElement>(null);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{
   const result=await vaultApi.badges();
   setBadges(result.badges);setRecent(result.recentUnlocks);
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setBusy(false)}
 },[onExpired]);

 useEffect(()=>{void load()},[load]);

 const openCreate=()=>{
  setEditingId(null);setForm(BLANK);setErrors({});setFormError(null);setEditorOpen(true);setNotice(null);
  requestAnimationFrame(()=>editorRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
 };

 const openEdit=(badge:VaultBadge)=>{
  setEditingId(badge.id);
  setForm({id:badge.id,name:badge.name,description:badge.description,emoji:badge.emoji,metric:badge.metric,threshold:String(badge.threshold),minGames:String(badge.minGames)});
  setErrors({});setFormError(null);setEditorOpen(true);setNotice(null);
  requestAnimationFrame(()=>editorRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
 };

 const closeEditor=()=>{setEditorOpen(false);setEditingId(null);setErrors({});setFormError(null)};

 const set=(key:keyof FormState,value:FormState[keyof FormState])=>{
  setForm(prev=>({...prev,[key]:value}));
  setErrors(prev=>{
   if(!(key in prev))return prev;
   const next={...prev};delete next[key];return next;
  });
 };

 const save=async(e:FormEvent)=>{
  e.preventDefault();
  setFormError(null);
  const local:Record<string,string>={};
  if(editingId===null&&!ID_RE.test(form.id.trim().toLowerCase()))local.id='Use 2 to 32 lowercase letters, numbers or underscores.';
  if(!form.name.trim())local.name='Name the badge.';
  if(!form.description.trim())local.description='Describe how it is earned.';
  if(!form.emoji.trim())local.emoji='Add an emoji.';
  const threshold=Number(form.threshold);
  if(!Number.isInteger(threshold)||threshold<0)local.threshold='Use a whole number, 0 or higher.';
  else if(form.metric==='accuracy'&&threshold>100)local.threshold='Accuracy thresholds go up to 100.';
  const minGames=Number(form.minGames===''?'0':form.minGames);
  if(!Number.isInteger(minGames)||minGames<0)local.minGames='Use a whole number, 0 or higher.';
  setErrors(local);
  if(Object.keys(local).length>0)return;

  const payload:VaultBadgeInput={
   ...(editingId===null?{id:form.id.trim().toLowerCase()}:{}),
   name:form.name.trim(),description:form.description.trim(),emoji:form.emoji.trim(),
   metric:form.metric,threshold:threshold,minGames:minGames,
  };
  setSaving(true);
  try{
   if(editingId===null){
    await vaultApi.createBadge(payload);
    setNotice(`Badge "${payload.name}" created.`);
   }else{
    const {id:_omit,...update}=payload;
    await vaultApi.updateBadge(editingId,update);
    setNotice(`Badge "${payload.name}" updated.`);
   }
   closeEditor();
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   const field=(err as VaultError).field;
   const message=errText(err);
   if(field&&field!=='form')setErrors({[field]:message});
   else setFormError(message);
  }finally{setSaving(false)}
 };

 const remove=async(id:string)=>{
  if(confirmId!==id){setConfirmId(id);return}
  setConfirmId(null);setError(null);setNotice(null);
  try{
   await vaultApi.deleteBadge(id);
   if(editingId===id)closeEditor();
   setNotice(`Badge "${id}" deleted.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 const revokeUnlock=async(row:VaultRecentUnlock)=>{
  const key=`${row.userId}:${row.badgeId}`;
  if(confirmUnlock!==key){setConfirmUnlock(key);return}
  setConfirmUnlock(null);setError(null);setNotice(null);
  try{
   await vaultApi.revokeAchievement(row.userId,row.badgeId);
   setNotice(`${row.emoji} ${row.badgeName} removed from ${row.username||row.email}.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 return(
  <div className="space-y-5">
   <Panel>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="font-display text-2xl font-extrabold">Badges</h2>
      <p className="mt-1 text-ink/65">Rules here decide which badges players unlock when they finish a game. Give one to a specific player from the Players tab.</p>
     </div>
     <MiniBtn tone="lime" onClick={openCreate}><Plus size={16}/> New badge</MiniBtn>
    </div>
    {notice&&<div className="mt-4"><OkNote message={notice}/></div>}
    {error&&<div className="mt-4"><ErrorNote message={error}/></div>}
   </Panel>

   {editorOpen&&(
    <div ref={editorRef}>
     <Panel className="border-2 border-ink">
      <div className="flex items-start justify-between gap-3">
       <h2 className="font-display text-2xl font-extrabold">{editingId===null?'New badge':`Edit badge: ${editingId}`}</h2>
       <MiniBtn onClick={closeEditor} aria-label="Close editor"><X size={16}/> Close</MiniBtn>
      </div>
      <form onSubmit={save} noValidate className="mt-4 space-y-4">
       {formError&&<ErrorNote message={formError}/>}
       <div className="grid grid-cols-1 gap-4 sm:grid-cols-[.7fr_1.6fr_.5fr]">
        <label className="block">
         <span className={labelCls}>Badge id</span>
         <input value={form.id} onChange={e=>set('id',e.target.value.toLowerCase())} disabled={editingId!==null} maxLength={32} placeholder="e.g. night_owl" className={`${inputCls} disabled:opacity-60`}/>
         <FieldError message={errors.id}/>
        </label>
        <label className="block">
         <span className={labelCls}>Name</span>
         <input value={form.name} onChange={e=>set('name',e.target.value)} maxLength={60} className={inputCls}/>
         <FieldError message={errors.name}/>
        </label>
        <label className="block">
         <span className={labelCls}>Emoji</span>
         <input value={form.emoji} onChange={e=>set('emoji',e.target.value)} maxLength={16} placeholder="🏅" className={inputCls}/>
         <FieldError message={errors.emoji}/>
        </label>
       </div>
       <label className="block">
        <span className={labelCls}>Description</span>
        <input value={form.description} onChange={e=>set('description',e.target.value)} maxLength={160} placeholder="Shown on the player's badge list" className={inputCls}/>
        <FieldError message={errors.description}/>
       </label>
       <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="block">
         <span className={labelCls}>Unlock when</span>
         <select aria-label="Unlock when" value={form.metric} onChange={e=>set('metric',e.target.value)} className={inputCls}>
          {METRICS.map(([value,label])=><option key={value} value={value}>{label}</option>)}
         </select>
         <FieldError message={errors.metric}/>
        </label>
        <label className="block">
         <span className={labelCls}>{form.metric==='accuracy'?'Percent needed':'Threshold'}</span>
         <input type="number" inputMode="numeric" min={0} max={form.metric==='accuracy'?100:undefined} value={form.threshold} onChange={e=>set('threshold',e.target.value)} className={inputCls}/>
         <FieldError message={errors.threshold}/>
        </label>
        <label className="block">
         <span className={labelCls}>Minimum games first</span>
         <input type="number" inputMode="numeric" min={0} value={form.minGames} onChange={e=>set('minGames',e.target.value)} className={inputCls}/>
         <FieldError message={errors.minGames}/>
        </label>
       </div>
       <p className="text-sm text-ink/60">Rule preview: {ruleText({metric:form.metric,threshold:Number(form.threshold)||0,minGames:Number(form.minGames)||0})}.</p>
       <div className="flex flex-wrap gap-2">
        <MiniBtn tone="lime" type="submit" disabled={saving}>{saving?'Saving…':editingId===null?'Create badge':'Save changes'}</MiniBtn>
        <MiniBtn onClick={closeEditor} disabled={saving}>Cancel</MiniBtn>
       </div>
      </form>
     </Panel>
    </div>
   )}

   <Panel>
    <h2 className="font-display text-2xl font-extrabold">All badges</h2>
    <div className="mt-4 space-y-2">
     {busy&&!badges&&<p className="font-bold text-ink/60">Loading badges…</p>}
     {badges&&badges.length===0&&<Empty>No badges yet. Create the first one.</Empty>}
     {badges?.map(badge=>(
      <div key={badge.id} className="rounded-2xl bg-cream px-4 py-3">
       <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
         <span className="text-3xl leading-none" aria-hidden>{badge.emoji}</span>
         <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
           <p className="font-bold">{badge.name}</p>
           <Chip>{badge.id}</Chip>
           <Chip tone="lav">{fmt(badge.unlockCount)} unlocked</Chip>
          </div>
          <p className="mt-0.5 text-sm text-ink/70">{badge.description}</p>
          <p className="mt-0.5 text-xs font-bold text-ink/50">{ruleText(badge)}</p>
         </div>
        </div>
        <div className="flex flex-wrap gap-1.5 sm:shrink-0">
         <MiniBtn onClick={()=>openEdit(badge)}><Pencil size={14}/> Edit</MiniBtn>
         {confirmId===badge.id?(
          <>
           <span className="self-center text-xs font-bold">{badge.unlockCount>0?`${fmt(badge.unlockCount)} unlocks go too.`:''}</span>
           <MiniBtn onClick={()=>setConfirmId(null)}>Cancel</MiniBtn>
           <MiniBtn tone="coral" onClick={()=>void remove(badge.id)}>Delete for good</MiniBtn>
          </>
         ):(
          <MiniBtn tone="coral" onClick={()=>void remove(badge.id)}>Delete</MiniBtn>
         )}
        </div>
       </div>
      </div>
     ))}
    </div>
   </Panel>

   <Panel>
    <h2 className="font-display text-2xl font-extrabold">Recent unlocks</h2>
    <p className="mt-1 text-ink/65">The 15 newest badges earned or granted. Remove a wrong one here or from the player's profile.</p>
    <div className="mt-4 space-y-2">
     {recent.length===0&&<Empty>No badges unlocked yet.</Empty>}
     {recent.map(row=>{
      const key=`${row.userId}:${row.badgeId}`;
      return(
       <div key={key} className="flex flex-wrap items-center gap-3 rounded-2xl bg-cream px-4 py-2.5">
        <span className="text-2xl" aria-hidden>{row.emoji}</span>
        <div className="min-w-0 flex-1">
         <p className="truncate text-sm font-bold">{row.badgeName} · {row.username||'No profile yet'}</p>
         <p className="truncate text-xs text-ink/60">{row.email} · {fmtDate(row.unlockedAt)}</p>
        </div>
        {confirmUnlock===key?(
         <>
          <MiniBtn onClick={()=>setConfirmUnlock(null)}>Cancel</MiniBtn>
          <MiniBtn tone="coral" onClick={()=>void revokeUnlock(row)}>Remove for good</MiniBtn>
         </>
        ):(
         <MiniBtn tone="coral" onClick={()=>void revokeUnlock(row)}>Remove</MiniBtn>
        )}
       </div>
      );
     })}
    </div>
   </Panel>
  </div>
 );
}


