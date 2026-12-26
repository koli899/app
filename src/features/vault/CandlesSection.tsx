import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {Search,Settings2,Users} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultCandleItem,VaultCandleSummary} from '../../services/vault';
import {
 CandlePips,Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,Pager,errText,fmt,fmtDate,inputCls,isAuthError,labelCls,
} from './shared';

/** Global candle rules plus every player row, per-player overrides and a manual refill pass. */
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
 const [maxInput,setMaxInput]=useState('3');
 const [refillInput,setRefillInput]=useState('15');
 const [settingsBusy,setSettingsBusy]=useState(false);
 const [editing,setEditing]=useState<string|null>(null);
 const [editMax,setEditMax]=useState('');
 const [editRefill,setEditRefill]=useState('');
 const [editBusy,setEditBusy]=useState<string|null>(null);
 const seeded=useRef(false);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{
   const result=await vaultApi.candles({q:query,page,limit:20});
   setSummary(result.summary);setData(result);
   if(!seeded.current){
    setMaxInput(String(result.settings.maxCandles));
    setRefillInput(String(Math.round(result.settings.refillSeconds/60)));
    seeded.current=true;
   }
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

 const saveSettings=async(e:FormEvent)=>{
  e.preventDefault();setError(null);setNotice(null);
  const maxCandles=Number(maxInput);
  if(!Number.isInteger(maxCandles)||maxCandles<1||maxCandles>20){setError('Max candles must be a whole number from 1 to 20.');return}
  const refillMinutes=Number(refillInput);
  if(!Number.isInteger(refillMinutes)||refillMinutes<1||refillMinutes>1440){setError('Refill time must be a whole number from 1 to 1440 minutes.');return}
  setSettingsBusy(true);
  try{
   const res=await vaultApi.saveCandleSettings({maxCandles,refillSeconds:refillMinutes*60});
   setNotice(`Saved: everyone gets ${res.settings.maxCandles} candles, one every ${Math.round(res.settings.refillSeconds/60)} min.`);
   seeded.current=false;
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setSettingsBusy(false)}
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

 const startEdit=(item:VaultCandleItem)=>{
  setEditing(item.userId);
  setEditMax(String(item.maxCandles??item.candles.max));
  setEditRefill(item.refillSeconds!=null?String(Math.round(item.refillSeconds/60)):'');
 };

 const saveOverride=async(item:VaultCandleItem)=>{
  setError(null);setNotice(null);
  const payload:{maxCandles?:number|null;refillSeconds?:number|null}={};
  if(editMax.trim()===''){payload.maxCandles=null}
  else{
   const value=Number(editMax);
   if(!Number.isInteger(value)||value<1||value>20){setError('Max candles must be a whole number from 1 to 20.');return}
   payload.maxCandles=value;
  }
  if(editRefill.trim()===''){payload.refillSeconds=null}
  else{
   const value=Number(editRefill);
   if(!Number.isInteger(value)||value<1||value>1440){setError('Refill time must be a whole number from 1 to 1440 minutes.');return}
   payload.refillSeconds=value*60;
  }
  setEditBusy(item.userId);
  try{
   await vaultApi.setUserCandles(item.userId,payload);
   setNotice(`${item.username||item.email}: personal candle rules saved.`);
   setEditing(null);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setEditBusy(null)}
 };

 const useGlobal=async(item:VaultCandleItem)=>{
  setError(null);setNotice(null);setEditBusy(item.userId);
  try{
   await vaultApi.setUserCandles(item.userId,{maxCandles:null,refillSeconds:null});
   setNotice(`${item.username||item.email}: back to the global candle rules.`);
   setEditing(null);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setEditBusy(null)}
 };

 const globalMax=summary?.max??3;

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
    <div className="flex items-center gap-2">
     <Settings2 size={18}/>
     <h3 className="font-display text-xl font-extrabold">Global candle rules</h3>
    </div>
    <p className="mt-1 text-ink/65">Applies to every player who has no personal override of their own.</p>
    <form onSubmit={saveSettings} className="mt-4 flex flex-wrap items-end gap-3">
     <label className="w-32">
      <span className={labelCls}>Max candles</span>
      <input type="number" min={1} max={20} value={maxInput} onChange={e=>setMaxInput(e.target.value)} className={inputCls}/>
     </label>
     <label className="w-40">
      <span className={labelCls}>Refill (minutes)</span>
      <input type="number" min={1} max={1440} value={refillInput} onChange={e=>setRefillInput(e.target.value)} className={inputCls}/>
     </label>
     <MiniBtn tone="ink" type="submit" disabled={settingsBusy}>{settingsBusy?'Saving…':'Save rules'}</MiniBtn>
     <p className="text-sm text-ink/55">New rule: up to {maxInput||'?'} candles, one every {refillInput||'?'} min.</p>
    </form>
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
    <p className="mt-3 text-sm text-ink/60">Every player is listed here. Players with no candle row yet (never spent a candle) show up as full ({globalMax} of {globalMax}); set candles or rules to start tracking them.</p>

    <div className="mt-4 space-y-2">
     {busy&&!data&&<p className="font-bold text-ink/60">Loading candles…</p>}
     {data&&data.items.length===0&&<Empty>No candle rows match that search.</Empty>}
     {data?.items.map(item=>{
      const hasOverride=item.maxCandles!=null||item.refillSeconds!=null;
      return(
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
          {!item.hasRow&&<Chip tone="plain">No row yet</Chip>}
          {hasOverride&&<Chip tone="lav">Custom</Chip>}
          <CandlePips state={item.candles}/>
         </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
         <p className="text-xs font-bold text-ink/50">
          {!item.hasRow
           ?'No candle row yet — set candles or rules to start tracking'
           :`${item.candles.candles>=item.candles.max?'Full':item.refillAt?`Next refill ${fmtDate(item.refillAt)}`:'Timer runs lazily on next read'} · updated ${fmtDate(item.updatedAt)}`}
          {hasOverride&&` · own rules: ${item.maxCandles??globalMax} candles / ${Math.round((item.refillSeconds??summary?.refillSeconds??900)/60)} min`}
         </p>
         <div className="flex flex-wrap gap-1.5">
          {item.hasRow?(
           <>
            <MiniBtn disabled={rowBusy===item.userId} onClick={()=>void setRow(item,{add:1},'added 1 candle')}>+1</MiniBtn>
            <MiniBtn tone="lav" disabled={rowBusy===item.userId} onClick={()=>void setRow(item,{candles:item.candles.max},'refilled to full')}>Fill</MiniBtn>
            <MiniBtn tone="coral" disabled={rowBusy===item.userId} onClick={()=>void setRow(item,{candles:0},'emptied')}>Empty</MiniBtn>
           </>
          ):(
           <MiniBtn tone="lav" disabled={rowBusy===item.userId} onClick={()=>void setRow(item,{candles:item.candles.max},'now tracking their candles')}>Start tracking</MiniBtn>
          )}
          <MiniBtn tone="white" disabled={rowBusy===item.userId} onClick={()=>editing===item.userId?setEditing(null):startEdit(item)}>{editing===item.userId?'Close':'Rules'}</MiniBtn>
         </div>
        </div>
        {editing===item.userId&&(
         <div className="mt-3 rounded-2xl bg-white px-3 py-3">
          <p className="text-sm font-bold text-ink/70">Personal candle rules for this player. Leave a field blank to use the global value.</p>
          <div className="mt-2 flex flex-wrap items-end gap-3">
           <label className="w-32">
            <span className={labelCls}>Max candles</span>
            <input type="number" min={1} max={20} value={editMax} onChange={e=>setEditMax(e.target.value)} className={inputCls} placeholder={String(globalMax)}/>
           </label>
           <label className="w-40">
            <span className={labelCls}>Refill (minutes)</span>
            <input type="number" min={1} max={1440} value={editRefill} onChange={e=>setEditRefill(e.target.value)} className={inputCls} placeholder={String(Math.round((summary?.refillSeconds??900)/60))}/>
           </label>
           <MiniBtn tone="ink" disabled={editBusy===item.userId} onClick={()=>void saveOverride(item)}>{editBusy===item.userId?'Saving…':'Save'}</MiniBtn>
           <MiniBtn tone="coral" disabled={editBusy===item.userId} onClick={()=>void useGlobal(item)}>Use global</MiniBtn>
          </div>
         </div>
        )}
       </div>
      );
     })}
    </div>
    {data&&<Pager page={data.page} pages={data.pages} onPage={setPage}/>}
   </Panel>
  </div>
 );
}
