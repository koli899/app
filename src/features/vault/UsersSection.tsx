import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {Search,Users,Trash2} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {PeriodStats,VaultBadge,VaultUserDetail,VaultUserItem} from '../../services/vault';
import {
 CandlePips,Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,Pager,errText,fmt,fmtDate,inputCls,isAuthError,labelCls,
} from './shared';

const PERIODS:['daily'|'weekly'|'all_time',string][]=[
 ['daily','Today'],['weekly','This week'],['all_time','All time'],
];

function StatLine({label,stats}:{label:string;stats:PeriodStats}){
 return(
  <div className="rounded-2xl bg-cream p-4">
   <p className="font-display text-lg font-extrabold">{label}</p>
   <dl className="mt-2 space-y-1 text-sm">
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Games</dt><dd className="font-bold tabular-nums">{fmt(stats.gamesPlayed)}</dd></div>
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Score</dt><dd className="font-bold tabular-nums">{fmt(stats.score)}</dd></div>
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Best game</dt><dd className="font-bold tabular-nums">{fmt(stats.highestScore)}</dd></div>
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Accuracy</dt><dd className="font-bold tabular-nums">{stats.accuracy}%</dd></div>
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Best streak</dt><dd className="font-bold tabular-nums">{stats.bestStreak}</dd></div>
   </dl>
  </div>
 );
}

/** Players: search, inspect one player, control candles, grant/revoke badges, remove a player. */
export default function UsersSection({onExpired}:{onExpired:()=>void}){
 const [queryInput,setQueryInput]=useState('');
 const [query,setQuery]=useState('');
 const [page,setPage]=useState(1);
 const [list,setList]=useState<{items:VaultUserItem[];total:number;page:number;pages:number;limit:number}|null>(null);
 const [listError,setListError]=useState<string|null>(null);
 const [listBusy,setListBusy]=useState(false);

 const [selectedId,setSelectedId]=useState<string|null>(null);
 const [detail,setDetail]=useState<VaultUserDetail|null>(null);
 const [detailError,setDetailError]=useState<string|null>(null);
 const [detailNotice,setDetailNotice]=useState<string|null>(null);
 const [detailBusy,setDetailBusy]=useState(false);
 const [actionError,setActionError]=useState<string|null>(null);
 const [badges,setBadges]=useState<VaultBadge[]>([]);
 const [badgeId,setBadgeId]=useState('');
 const [unlockDate,setUnlockDate]=useState('');
 const [confirmDelete,setConfirmDelete]=useState(false);
 const detailRef=useRef<HTMLDivElement>(null);

 const loadList=useCallback(async()=>{
  setListBusy(true);setListError(null);
  try{setList(await vaultApi.users({q:query,page,limit:20}))}
  catch(err){
   if(isAuthError(err)){onExpired();return}
   setListError(errText(err));
  }finally{setListBusy(false)}
 },[query,page,onExpired]);

 useEffect(()=>{void loadList()},[loadList]);

 useEffect(()=>{
  let cancelled=false;
  void vaultApi.badges().then(data=>{if(!cancelled)setBadges(data.badges)}).catch(()=>undefined);
  return()=>{cancelled=true};
 },[]);

 const loadDetail=useCallback(async(id:string)=>{
  setDetailBusy(true);setDetailError(null);
  try{setDetail(await vaultApi.user(id))}
  catch(err){
   if(isAuthError(err)){onExpired();return}
   setDetailError(errText(err));
  }finally{setDetailBusy(false)}
 },[onExpired]);

 const selectUser=(id:string)=>{
  if(selectedId!==id){
   setSelectedId(id);setDetail(null);setDetailNotice(null);setActionError(null);setConfirmDelete(false);
  }
  void loadDetail(id);
 };

 useEffect(()=>{
  if(selectedId&&window.innerWidth<1024){
   detailRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
  }
 },[selectedId]);

 const submitSearch=(e:FormEvent)=>{
  e.preventDefault();
  setPage(1);
  setQuery(queryInput.trim());
 };

 const runDetailAction=async(action:()=>Promise<void>,notice?:string)=>{
  setActionError(null);setDetailNotice(null);
  try{
   await action();
   if(notice)setDetailNotice(notice);
   if(selectedId)await loadDetail(selectedId);
   await loadList();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setActionError(errText(err));
  }
 };

 const setCandles=(payload:{candles?:number;add?:number;minutes?:number},notice:string)=>{
  if(!selectedId||!detail)return;
  void runDetailAction(()=>vaultApi.setUserCandles(selectedId,payload).then(()=>undefined),notice);
 };

 const grant=()=>{
  if(!selectedId||!badgeId)return;
  const payload: {badgeId:string;unlockedAt?:string}={badgeId};
  if(unlockDate){
   const date=new Date(`${unlockDate}T12:00:00`);
   if(!Number.isNaN(date.getTime()))payload.unlockedAt=date.toISOString();
  }
  void runDetailAction(()=>vaultApi.grantAchievement(selectedId,payload).then(()=>undefined),'Achievement added.');
 };

 const revoke=(id:string)=>{
  if(!selectedId)return;
  void runDetailAction(()=>vaultApi.revokeAchievement(selectedId,id).then(()=>undefined),'Achievement removed.');
 };

 const removeUser=async()=>{
  if(!selectedId)return;
  if(!confirmDelete){setConfirmDelete(true);return}
  setActionError(null);setDetailNotice(null);
  try{
   await vaultApi.deleteUser(selectedId);
   setSelectedId(null);setDetail(null);setConfirmDelete(false);
   await loadList();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setActionError(errText(err));
  }
 };

 return(
  <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_.95fr]">
   <div>
    <Panel>
     <h2 className="font-display text-2xl font-extrabold">Players</h2>
     <form onSubmit={submitSearch} className="mt-3 flex flex-wrap gap-2">
      <label className="min-w-0 flex-1">
       <span className="sr-only">Search players</span>
       <input value={queryInput} onChange={e=>setQueryInput(e.target.value)} placeholder="Search name, email or user id" className={inputCls}/>
      </label>
      <MiniBtn tone="ink" type="submit"><Search size={15}/> Search</MiniBtn>
      {query&&<MiniBtn onClick={()=>{setQueryInput('');setQuery('');setPage(1)}}>Clear</MiniBtn>}
     </form>
     {listError&&<div className="mt-3"><ErrorNote message={listError}/></div>}
     <div className="mt-4 space-y-2">
      {listBusy&&!list&&<p className="font-bold text-ink/60">Loading players…</p>}
      {list&&list.items.length===0&&<Empty>No players match that search.</Empty>}
      {list?.items.map(item=>{
       const active=selectedId===item.id;
       return(
        <button
         key={item.id}
         type="button"
         onClick={()=>selectUser(item.id)}
         aria-pressed={active}
         className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-left transition ${active?'border-ink bg-lime/35':'border-transparent bg-cream hover:border-ink/20'}`}
        >
         <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-xl" aria-hidden>{item.avatar||<Users size={18}/>}</span>
         <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{item.username||'No profile yet'}</span>
          <span className="block truncate text-sm text-ink/60">{item.email}</span>
          <span className="mt-0.5 block text-xs font-bold text-ink/50">{fmt(item.gamesPlayed)} games · {fmt(item.score)} pts · joined {fmtDate(item.joinedAt)}</span>
         </span>
         <CandlePips state={item.candles}/>
        </button>
       );
      })}
     </div>
     {list&&<Pager page={list.page} pages={list.pages} onPage={setPage}/>}
     {list&&<p className="mt-3 text-sm font-bold text-ink/50">{fmt(list.total)} player{list.total===1?'':'s'} total</p>}
    </Panel>
   </div>

   <div ref={detailRef} className="order-first space-y-4 lg:order-none lg:sticky lg:top-4">
    {!selectedId&&(
     <Panel className="text-ink/65">
      <h2 className="font-display text-2xl font-extrabold text-ink">Pick a player</h2>
      <p className="mt-2">Search or tap someone on the left to control their candles, stats and badges.</p>
     </Panel>
    )}

    {selectedId&&detailBusy&&!detail&&<Panel><p className="font-bold text-ink/60">Loading player…</p></Panel>}
    {selectedId&&detailError&&!detail&&<Panel><ErrorNote message={detailError}/></Panel>}
    {detailError&&detail&&<ErrorNote message={detailError}/>}

    {detail&&(
     <div className="space-y-4">
      <Panel>
       <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
         <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-cream text-3xl" aria-hidden>{detail.user.avatar||<Users size={22}/>}</span>
         <div className="min-w-0">
          <h2 className="truncate font-display text-2xl font-extrabold leading-tight">{detail.user.username||'No profile yet'}</h2>
          <p className="truncate text-sm text-ink/60">{detail.user.email}</p>
          <p className="mt-0.5 text-xs font-bold text-ink/50">Joined {fmtDate(detail.user.joinedAt)} · {detail.user.googleLinked?'Google linked':'no Google link'} · id {detail.user.id.slice(0,8)}…</p>
         </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
         {detail.user.googleLinked&&<Chip tone="lime">Google</Chip>}
         <Chip>{detail.progress.solved}/{detail.progress.totalQuestions} solved</Chip>
        </div>
       </div>

       {detailNotice&&<div className="mt-3"><OkNote message={detailNotice}/></div>}
       {actionError&&<div className="mt-3"><ErrorNote message={actionError}/></div>}

       <div className="mt-5 rounded-3xl bg-night p-4 text-paper">
        <div className="flex flex-wrap items-center justify-between gap-3">
         <div>
          <p className="text-sm font-bold text-paper/60">Candles</p>
          <div className="mt-1 flex items-center gap-3">
           <CandlePips state={detail.candles}/>
          </div>
         </div>
         <p className="text-sm text-paper/60">Current match: <span className="font-bold text-paper tabular-nums">{fmt(detail.currentMatch.score)}</span></p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
         {[0,1,2,3].map(count=>(
          <MiniBtn key={count} tone={detail.candles.candles===count?'lime':'white'} onClick={()=>setCandles({candles:count},`Candles set to ${count}.`)}>Set {count}</MiniBtn>
         ))}
         <MiniBtn tone="lav" disabled={detail.candles.candles>=detail.candles.max} onClick={()=>setCandles({add:1},'Added one candle.')}>+1</MiniBtn>
         {detail.candles.candles<detail.candles.max&&(
          <MiniBtn tone="lav" onClick={()=>setCandles({candles:detail.candles.candles,minutes:1},'Next candle will light in 1 minute.')}>Light next in 1 min</MiniBtn>
         )}
        </div>
       </div>

       <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {PERIODS.map(([key,label])=><StatLine key={key} label={label} stats={detail.stats[key]}/>)}
       </div>
      </Panel>

      <Panel>
       <h3 className="font-display text-xl font-extrabold">Badges</h3>
       <div className="mt-3 space-y-2">
        {detail.achievements.length===0&&<Empty>No badges unlocked yet.</Empty>}
        {detail.achievements.map(row=>(
         <div key={row.badgeId} className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2">
          <span className="text-2xl" aria-hidden>{row.emoji}</span>
          <span className="min-w-0 flex-1">
           <span className="block truncate font-bold">{row.name}</span>
           <span className="block truncate text-xs text-ink/60">{row.badgeId} · unlocked {fmtDate(row.unlockedAt)}</span>
          </span>
          <MiniBtn tone="coral" onClick={()=>revoke(row.badgeId)}>Remove</MiniBtn>
         </div>
        ))}
       </div>
       <div className="mt-4 rounded-2xl border-2 border-ink/15 p-3">
        <p className="font-bold">Add a badge manually</p>
        {badges.length===0?<p className="mt-1 text-sm text-ink/60">Create a badge first in the Badges tab.</p>:(
         <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="min-w-36 flex-1">
           <span className={labelCls}>Badge</span>
           <select aria-label="Badge" value={badgeId} onChange={e=>setBadgeId(e.target.value)} className={inputCls}>
            <option value="">Choose a badge</option>
            {badges.map(badge=><option key={badge.id} value={badge.id}>{badge.emoji} {badge.name}</option>)}
           </select>
          </label>
          <label>
           <span className={labelCls}>Unlock date (optional)</span>
           <input type="date" value={unlockDate} onChange={e=>setUnlockDate(e.target.value)} className={inputCls}/>
          </label>
          <MiniBtn tone="lime" disabled={!badgeId} onClick={grant}>Add badge</MiniBtn>
         </div>
        )}
       </div>
       <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t-2 border-ink/10 pt-4">
        {confirmDelete?(
         <>
          <span className="text-sm font-bold">Delete this player and all their stats?</span>
          <MiniBtn onClick={()=>setConfirmDelete(false)}>Cancel</MiniBtn>
          <MiniBtn tone="coral" onClick={()=>void removeUser()}><Trash2 size={14}/> Delete for good</MiniBtn>
         </>
        ):(
         <MiniBtn tone="white" onClick={()=>void removeUser()}><Trash2 size={14}/> Delete player</MiniBtn>
        )}
       </div>
      </Panel>
     </div>
    )}
   </div>
  </div>
 );
}


