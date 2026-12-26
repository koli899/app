import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {Search,Users} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultCandleItem,VaultCandleSummary} from '../../services/vault';
import {
 CandlePips,Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,Pager,errText,fmt,fmtDate,inputCls,isAuthError,
} from './shared';

/** Candle overview for every player row plus quick per-row overrides and a manual refill pass. */
export default function CandlesSection({onExpired}:{onExpired:()=>void}){
 const [queryInput,setQueryInput]=useState('');
 const [query,setQuery]=useState('');
 const [page,setPage]=useState(1);
 const [summary,setSummary]=useState<VaultCandleSummary|null>(null);
 const [data,setData]=useState<{items:VaultCandleItem[];total:number;page:number;pages:number}|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [rowBusy,setRowBusy]=useState<string|null>(null);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{
   const result=await vaultApi.candles({q:query,page,limit:20});
   setSummary(result.summary);setData(result);
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setBusy(false)}
 },[query,page,onExpired]);

 useEffect(()=>{void load()},[load]);

 const submit=(e:FormEvent)=>{
  e.preventDefault();setPage(1);setQuery(queryInput.trim());
 };

 const refill=async()=>{
  setError(null);setNotice(null);
  try{
   const result=await vaultApi.refillCandles();
   setNotice(result.updated>0?`Refilled ${fmt(result.updated)} due row${result.updated===1?'':'s'}.`:'Nothing was due.');
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 const setRow=async(item:VaultCandleItem,payload:{candles?:number;add?:number},label:string)=>{
  setError(null);setNotice(null);setRowBusy(item.userId);
  try{
   await vaultApi.setUserCandles(item.userId,payload);
   setNotice(`${item.username||item.email}: ${label}.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setRowBusy(null)}
 };

 return(
  <div className="space-y-5">
   <Panel>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="font-display text-2xl font-extrabold">Candles</h2>
      <p className="mt-1 text-ink/65">One game burns one candle. Each lights again after {summary?Math.round(summary.refillSeconds/60):15} minutes, one at a time.</p>
     </div>
     <MiniBtn tone="lav" onClick={()=>void refill()}>Run refill now</MiniBtn>
    </div>
    {summary&&(
     <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
      <div><dt className="text-sm font-bold text-ink/60">Lit right now</dt><dd className="font-display text-3xl font-black tabular-nums">{fmt(summary.available)}</dd></div>
      <div><dt className="text-sm font-bold text-ink/60">Full</dt><dd className="font-display text-3xl font-black tabular-nums">{fmt(summary.full)}</dd></div>
      <div><dt className="text-sm font-bold text-ink/60">Empty</dt><dd className="font-display text-3xl font-black tabular-nums">{fmt(summary.empty)}</dd></div>
      <div><dt className="text-sm font-bold text-ink/60">Charging</dt><dd className="font-display text-3xl font-black tabular-nums">{fmt(summary.charging)}</dd></div>
      <div><dt className="text-sm font-bold text-ink/60">Due now</dt><dd className="font-display text-3xl font-black tabular-nums">{fmt(summary.dueNow)}</dd></div>
     </dl>
    )}
    {notice&&<div className="mt-4"><OkNote message={notice}/></div>}
    {error&&<div className="mt-4"><ErrorNote message={error}/></div>}
   </Panel>

   <Panel>
    <form onSubmit={submit} className="flex flex-wrap gap-2">
     <label className="min-w-0 flex-1">
      <span className="sr-only">Search candle rows</span>
      <input value={queryInput} onChange={e=>setQueryInput(e.target.value)} placeholder="Search players with a candle row" className={inputCls}/>
     </label>
     <MiniBtn tone="ink" type="submit"><Search size={15}/> Search</MiniBtn>
     {query&&<MiniBtn onClick={()=>{setQueryInput('');setQuery('');setPage(1)}}>Clear</MiniBtn>}
    </form>
    <p className="mt-3 text-sm text-ink/60">Players without a row have never spent a candle, so they count as full ({summary?.max??3} of {summary?.max??3}) and appear in totals, not here.</p>

    <div className="mt-4 space-y-2">
     {busy&&!data&&<p className="font-bold text-ink/60">Loading candles…</p>}
     {data&&data.items.length===0&&<Empty>No candle rows match that search.</Empty>}
     {data?.items.map(item=>(
      <div key={item.userId} className="rounded-2xl bg-cream px-4 py-3">
       <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
         <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-xl" aria-hidden>{item.avatar||<Users size={18}/>}</span>
         <div className="min-w-0">
          <p className="truncate font-bold">{item.username||'No profile yet'}</p>
          <p className="truncate text-sm text-ink/60">{item.email}</p>
         </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
         {item.due&&<Chip tone="coral">Due now</Chip>}
         <CandlePips state={item.candles}/>
        </div>
       </div>
       <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-ink/50">
         {item.candles.candles>=item.candles.max?'Full':item.refillAt?`Next refill ${fmtDate(item.refillAt)}`:'Timer runs lazily on next read'} · updated {fmtDate(item.updatedAt)}
        </p>
        <div className="flex flex-wrap gap-1.5">
         <MiniBtn disabled={rowBusy===item.userId} onClick={()=>void setRow(item,{add:1},'added 1 candle')}>+1</MiniBtn>
         <MiniBtn tone="lav" disabled={rowBusy===item.userId} onClick={()=>void setRow(item,{candles:item.candles.max},'refilled to full')}>Fill</MiniBtn>
         <MiniBtn tone="coral" disabled={rowBusy===item.userId} onClick={()=>void setRow(item,{candles:0},'emptied')}>Empty</MiniBtn>
        </div>
       </div>
      </div>
     ))}
    </div>
    {data&&<Pager page={data.page} pages={data.pages} onPage={setPage}/>}
   </Panel>
  </div>
 );
}
