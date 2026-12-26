import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {ArrowDown,ArrowUp,CalendarDays,Pencil,Search,Trash2,X} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultDailyBoardItem,VaultDailyQuestion,VaultDailySlot,VaultQuestionItem} from '../../services/vault';
import {DAILY_QUESTION_COUNT,DAILY_THEME_MAX,DAILY_THEME_MIN,formatDateKey,todayKey} from '../../utils/daily';
import {
 Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,errText,fmt,fmtDate,inputCls,isAuthError,labelCls,
} from './shared';

const DIFF_TONE:Record<string,string>={easy:'lime',medium:'lav',hard:'coral'};

interface Draft{theme:string;questions:VaultDailyQuestion[]}

function FieldError({message}:{message?:string}){
 if(!message)return null;
 return <span role="alert" className="mt-1 inline-block rounded-lg bg-coral/25 px-2 py-1 text-sm font-bold">{message}</span>;
}

/**
 * Daily challenge scheduler: pick a theme and exactly seven questions for today
 * and each of the next seven days. A day that players have already taken keeps
 * its questions (the server refuses to swap them) but its theme stays editable.
 */
export default function DailySection({onExpired}:{onExpired:()=>void}){
 const [slots,setSlots]=useState<VaultDailySlot[]|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [confirmDate,setConfirmDate]=useState<string|null>(null);
 const [boardDate,setBoardDate]=useState<string|null>(null);

 // Editor state
 const [editing,setEditing]=useState<string|null>(null);
 const [draft,setDraft]=useState<Draft>({theme:'',questions:[]});
 const [locked,setLocked]=useState(false);
 const [themeError,setThemeError]=useState<string|undefined>(undefined);
 const [formError,setFormError]=useState<string|null>(null);
 const [saving,setSaving]=useState(false);
 const editorRef=useRef<HTMLDivElement>(null);

 // Question picker state
 const [queryInput,setQueryInput]=useState('');
 const [results,setResults]=useState<VaultQuestionItem[]|null>(null);
 const [searching,setSearching]=useState(false);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{const data=await vaultApi.dailyChallenges();setSlots(data.slots)}
  catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setBusy(false)}
 },[onExpired]);

 useEffect(()=>{void load()},[load]);

 const runSearch=useCallback(async(q:string)=>{
  setSearching(true);
  try{const data=await vaultApi.questions({q:q.trim(),page:1,limit:20});setResults(data.items)}
  catch(err){
   if(isAuthError(err)){onExpired();return}
   setResults([]);
  }finally{setSearching(false)}
 },[onExpired]);

 const openEditor=(slot:VaultDailySlot)=>{
  setEditing(slot.date);
  setDraft({theme:slot.theme,questions:slot.questions});
  setLocked(slot.attempts>0);
  setThemeError(undefined);setFormError(null);setNotice(null);
  setQueryInput('');setResults(null);
  void runSearch('');
  requestAnimationFrame(()=>editorRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
 };

 const closeEditor=()=>{setEditing(null);setDraft({theme:'',questions:[]});setLocked(false);setThemeError(undefined);setFormError(null)};

 const addQuestion=(item:VaultQuestionItem)=>{
  setDraft(prev=>{
   if(prev.questions.length>=DAILY_QUESTION_COUNT)return prev;
   if(prev.questions.some(q=>q.id===item.id))return prev;
   return{...prev,questions:[...prev.questions,{id:item.id,question:item.question,category:item.category,difficulty:item.difficulty}]};
  });
 };

 const removeQuestion=(id:number)=>{
  setDraft(prev=>({...prev,questions:prev.questions.filter(q=>q.id!==id)}));
 };

 const move=(id:number,delta:number)=>{
  setDraft(prev=>{
   const index=prev.questions.findIndex(q=>q.id===id);
   const target=index+delta;
   if(index<0||target<0||target>=prev.questions.length)return prev;
   const next=[...prev.questions];
   [next[index],next[target]]=[next[target],next[index]];
   return{...prev,questions:next};
  });
 };

 const save=async(e:FormEvent)=>{
  e.preventDefault();
  if(!editing)return;
  setFormError(null);
  const theme=draft.theme.trim();
  const themeLen=[...theme].length;
  if(themeLen<DAILY_THEME_MIN||themeLen>DAILY_THEME_MAX){
   setThemeError(`Theme must be ${DAILY_THEME_MIN} to ${DAILY_THEME_MAX} characters.`);
   return;
  }
  setThemeError(undefined);
  if(draft.questions.length!==DAILY_QUESTION_COUNT){
   setFormError(`Pick exactly ${DAILY_QUESTION_COUNT} questions (you have ${draft.questions.length}).`);
   return;
  }
  setSaving(true);
  try{
   const {slot}=await vaultApi.saveDailyChallenge(editing,{theme,questionIds:draft.questions.map(q=>q.id)});
   setNotice(`${formatDateKey(slot.date)} saved: "${slot.theme}" with ${slot.questionIds.length} questions.`);
   closeEditor();
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   const message=errText(err);
   if('field' in (err as object)&&(err as {field:string}).field==='theme')setThemeError(message);
   else setFormError(message);
  }finally{setSaving(false)}
 };

 const remove=async(date:string)=>{
  if(confirmDate!==date){setConfirmDate(date);return}
  setConfirmDate(null);setError(null);setNotice(null);
  try{
   await vaultApi.deleteDailyChallenge(date);
   if(editing===date)closeEditor();
   setNotice(`${formatDateKey(date)} cleared.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 const selectedIds=useMemo(()=>new Set(draft.questions.map(q=>q.id)),[draft.questions]);
 const full=draft.questions.length>=DAILY_QUESTION_COUNT;
 const today=todayKey();

 return(
  <div className="space-y-5">
   <Panel>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="font-display text-2xl font-extrabold">Daily challenge</h2>
      <p className="mt-1 text-ink/65">Set a theme and {DAILY_QUESTION_COUNT} questions for today and the next seven days. Players get one attempt per day, and every day keeps its own leaderboard.</p>
     </div>
     <MiniBtn onClick={()=>void load()} disabled={busy}>{busy?'Refreshing…':'Refresh'}</MiniBtn>
    </div>
    {notice&&<div className="mt-4"><OkNote message={notice}/></div>}
    {error&&<div className="mt-4"><ErrorNote message={error}/></div>}
   </Panel>

   {editing&&(
    <div ref={editorRef}>
     <Panel className="border-2 border-ink">
      <div className="flex flex-wrap items-start justify-between gap-3">
       <div>
        <h2 className="font-display text-2xl font-extrabold">{formatDateKey(editing)}{editing===today?' · Today':''}</h2>
        <p className="mt-1 text-ink/65">Pick the theme and the seven questions in play order.</p>
       </div>
       <MiniBtn onClick={closeEditor} aria-label="Close editor"><X size={16}/> Close</MiniBtn>
      </div>

      {locked&&(
       <p className="mt-4 rounded-2xl bg-lav px-4 py-3 font-bold text-night">Players have already taken this day. Questions are locked, but you can still change the theme.</p>
      )}

      <form onSubmit={save} noValidate className="mt-4 space-y-4">
       {formError&&<ErrorNote message={formError}/>}
       <label className="block">
        <span className={labelCls}>Theme</span>
        <input value={draft.theme} onChange={e=>{setDraft(prev=>({...prev,theme:e.target.value}));setThemeError(undefined)}} maxLength={DAILY_THEME_MAX} placeholder="e.g. Space and the solar system" className={inputCls}/>
        <FieldError message={themeError}/>
       </label>

       <div>
        <span className={labelCls}>Questions ({draft.questions.length}/{DAILY_QUESTION_COUNT})</span>
        {draft.questions.length===0?<Empty>No questions picked yet. Search below and add seven.</Empty>:(
         <ol className="space-y-2">
          {draft.questions.map((q,index)=>(
           <li key={q.id} className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink font-display text-sm font-black text-cream">{index+1}</span>
            <span className="min-w-0 flex-1">
             <span className="block truncate text-sm font-bold">{q.question}</span>
             <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
              {q.category&&<Chip>{q.category}</Chip>}
              {q.difficulty&&<Chip tone={DIFF_TONE[q.difficulty] as 'lime'|'lav'|'coral'}>{q.difficulty}</Chip>}
             </span>
            </span>
            <span className="flex shrink-0 gap-1.5">
             <MiniBtn aria-label="Move up" disabled={locked||index===0} onClick={()=>move(q.id,-1)}><ArrowUp size={14}/></MiniBtn>
             <MiniBtn aria-label="Move down" disabled={locked||index===draft.questions.length-1} onClick={()=>move(q.id,1)}><ArrowDown size={14}/></MiniBtn>
             <MiniBtn tone="coral" aria-label="Remove" disabled={locked} onClick={()=>removeQuestion(q.id)}><Trash2 size={14}/></MiniBtn>
            </span>
           </li>
          ))}
         </ol>
        )}
       </div>

       {!locked&&(
        <div className="rounded-2xl border-2 border-ink/15 p-3">
         {/* Kept out of a nested <form>: this picker lives inside the day's save form. */}
         <div className="flex gap-2">
          <input value={queryInput} onChange={e=>setQueryInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void runSearch(queryInput)}}} placeholder="Search the question bank…" className={inputCls}/>
          <MiniBtn tone="ink" disabled={searching} aria-label="Search" onClick={()=>void runSearch(queryInput)}><Search size={16}/></MiniBtn>
         </div>
         <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
          {searching&&<p className="py-3 text-center font-bold text-ink/60">Searching…</p>}
          {!searching&&results?.length===0&&<Empty>No questions match that search.</Empty>}
          {!searching&&results?.map(item=>{
           const added=selectedIds.has(item.id);
           return(
            <div key={item.id} className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2">
             <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{item.question}</span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
               <Chip>#{item.id}</Chip>
               {item.category&&<Chip>{item.category}</Chip>}
               <Chip tone={DIFF_TONE[item.difficulty] as 'lime'|'lav'|'coral'}>{item.difficulty}</Chip>
              </span>
             </span>
             <MiniBtn tone={added?'white':'lime'} disabled={added||full} onClick={()=>addQuestion(item)}>{added?'Added':full?'Full':'Add'}</MiniBtn>
            </div>
           );
          })}
         </div>
        </div>
       )}

       <div className="flex flex-wrap gap-2">
        <MiniBtn tone="lime" type="submit" disabled={saving}>{saving?'Saving…':'Save this day'}</MiniBtn>
        <MiniBtn onClick={closeEditor} disabled={saving}>Cancel</MiniBtn>
       </div>
      </form>
     </Panel>
    </div>
   )}

   <Panel>
    <h2 className="font-display text-2xl font-extrabold">Schedule</h2>
    <p className="mt-1 text-ink/65">Today and the next seven days, in order.</p>
    <div className="mt-4 space-y-2">
     {busy&&!slots&&<p className="font-bold text-ink/60">Loading the schedule…</p>}
     {slots?.map(slot=>{
      const set=slot.theme!==''&&slot.questionIds.length===DAILY_QUESTION_COUNT;
      return(
       <div key={slot.date} className="rounded-2xl bg-cream px-4 py-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
         <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
           <span className="inline-flex items-center gap-1.5 font-bold"><CalendarDays size={16}/>{formatDateKey(slot.date)}</span>
           {slot.date===today&&<Chip tone="lime">Today</Chip>}
           {set?<Chip tone="lav">{slot.questionIds.length} questions</Chip>:<Chip tone="coral">Not set</Chip>}
           {slot.attempts>0&&<Chip>{fmt(slot.completed)}/{fmt(slot.attempts)} played</Chip>}
          </div>
          <p className="mt-1 truncate font-display text-lg font-extrabold">{set?slot.theme:<span className="text-ink/40">No theme yet</span>}</p>
          {slot.updatedAt&&<p className="text-xs text-ink/50">Updated {fmtDate(slot.updatedAt)}</p>}
         </div>
         <div className="flex flex-wrap gap-1.5 sm:shrink-0">
          <MiniBtn onClick={()=>openEditor(slot)}><Pencil size={14}/>{set?'Edit':'Set up'}</MiniBtn>
          <MiniBtn onClick={()=>setBoardDate(slot.date)}>Board</MiniBtn>
          {set&&(
           confirmDate===slot.date?(
            <>
             <MiniBtn onClick={()=>setConfirmDate(null)}>Cancel</MiniBtn>
             <MiniBtn tone="coral" disabled={slot.attempts>0} onClick={()=>void remove(slot.date)}>{slot.attempts>0?'Locked':'Clear for good'}</MiniBtn>
            </>
           ):(
            <MiniBtn tone="coral" onClick={()=>void remove(slot.date)}>Clear</MiniBtn>
           )
          )}
         </div>
        </div>
       </div>
      );
     })}
    </div>
   </Panel>

   {boardDate&&<BoardPanel date={boardDate} onClose={()=>setBoardDate(null)} onExpired={onExpired}/>}
  </div>
 );
}

/** That day's completed board, loaded on demand. */
function BoardPanel({date,onClose,onExpired}:{date:string;onClose:()=>void;onExpired:()=>void}){
 const [items,setItems]=useState<VaultDailyBoardItem[]|null>(null);
 const [completed,setCompleted]=useState(0);
 const [error,setError]=useState<string|null>(null);

 useEffect(()=>{
  let live=true;
  setItems(null);setError(null);
  vaultApi.dailyLeaderboard(date)
   .then(result=>{if(live){setItems(result.items);setCompleted(result.completed)}})
   .catch(err=>{
    if(!live)return;
    if(isAuthError(err)){onExpired();return}
    setError(errText(err));
   });
  return()=>{live=false};
 },[date,onExpired]);

 return(
  <Panel>
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h2 className="font-display text-2xl font-extrabold">Board · {formatDateKey(date)}</h2>
     <p className="mt-1 text-ink/65">{fmt(completed)} completed {completed===1?'attempt':'attempts'}.</p>
    </div>
    <MiniBtn onClick={onClose} aria-label="Close board"><X size={16}/> Close</MiniBtn>
   </div>
   <div className="mt-4 space-y-2">
    {error&&<ErrorNote message={error}/>}
    {!error&&!items&&<p className="font-bold text-ink/60">Loading the board…</p>}
    {items&&items.length===0&&<Empty>Nobody has finished this day yet.</Empty>}
    {items?.map(row=>(
     <div key={row.userId} className="flex items-center gap-3 rounded-2xl bg-cream px-4 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-display text-sm font-black tabular-nums text-cream">{row.rank}</span>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-2xl">{row.avatar||'🙂'}</span>
      <span className="min-w-0 flex-1">
       <span className="block truncate font-bold">{row.username}</span>
       <span className="block text-sm text-ink/60">{row.correctAnswers}/{row.totalQuestions} correct · best streak {row.bestStreak} · {fmtDate(row.completedAt)}</span>
      </span>
      <span className="font-display text-lg font-black tabular-nums">{fmt(row.score)}</span>
     </div>
    ))}
   </div>
  </Panel>
 );
}
