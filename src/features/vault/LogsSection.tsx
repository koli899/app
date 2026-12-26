import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {Activity,RefreshCw,Search,Trash2} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultCronStatus,VaultLogLevel,VaultLogSnapshot} from '../../services/vault';
import {Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,errText,fmt,inputCls,isAuthError} from './shared';

/**
 * Live tail for the control room: the two in-process crons plus every server
 * log line captured by the ring buffer. `console.error` / `console.warn` /
 * `console.log` are funnelled in automatically, so the app needs no call-site
 * changes. The buffer is per-process and reset on restart, hence the "live" note.
 */

const POLL_MS=5000;
const LEVEL_TABS:[VaultLogLevel|'all',string][]=[['all','All'],['error','Errors'],['warn','Warnings'],['info','Info']];

const LEVEL_META:Record<VaultLogLevel,{label:string;tone:'plain'|'lime'|'coral'|'lav'}>={
 error:{label:'Error',tone:'coral'},
 warn:{label:'Warn',tone:'lav'},
 info:{label:'Info',tone:'plain'},
};

function fmtInterval(ms:number){
 if(ms%60_000===0)return `${ms/60_000}m`;
 if(ms%1_000===0)return `${ms/1_000}s`;
 return `${Math.round(ms/1_000)}s`;
}

function relTime(iso:string|null,now:number){
 if(!iso)return '—';
 const diff=new Date(iso).getTime()-now;
 const seconds=Math.round(Math.abs(diff)/1_000);
 const text=seconds<60?`${seconds}s`:seconds<3_600?`${Math.round(seconds/60)}m`:`${Math.round(seconds/3_600)}h`;
 return diff>=0?`in ${text}`:`${text} ago`;
}

function fmtDuration(ms:number|null){
 if(ms===null)return '—';
 return ms<1_000?`${ms} ms`:`${(ms/1_000).toFixed(1)} s`;
}

function CronCard({cron,now}:{cron:VaultCronStatus;now:number}){
 const state=cron.running?'Running':cron.enabled?'Scheduled':'Idle';
 const tone:'plain'|'lime'|'lav'|'coral'=cron.failures>0?'coral':cron.running?'lime':cron.enabled?'plain':'lav';
 const last=cron.lastError?`Last error: ${cron.lastError}`:cron.lastResult?`Last: ${cron.lastResult}`:null;
 return(
  <div className="rounded-2xl border-2 border-ink/10 bg-cream p-4">
   <div className="flex items-center justify-between gap-2">
    <p className="truncate font-display text-lg font-extrabold">{cron.label}</p>
    <Chip tone={tone}>{state}</Chip>
   </div>
   <dl className="mt-2 space-y-1 text-sm">
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Interval</dt><dd className="font-bold tabular-nums">every {fmtInterval(cron.intervalMs)}</dd></div>
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Last run</dt><dd className="font-bold tabular-nums">{cron.lastRunAt?`${relTime(cron.lastRunAt,now)} · ${fmtDuration(cron.lastDurationMs)}`:'never'}</dd></div>
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Next run</dt><dd className="font-bold tabular-nums">{cron.enabled?relTime(cron.nextRunAt,now):'paused'}</dd></div>
    <div className="flex justify-between gap-2"><dt className="text-ink/65">Runs</dt><dd className="font-bold tabular-nums">{fmt(cron.runs)}{cron.failures>0&&<span className="ml-1 text-coral">· {fmt(cron.failures)} failed</span>}</dd></div>
   </dl>
   {last&&<p className={`mt-2 line-clamp-2 text-xs font-bold ${cron.lastError?'text-coral':'text-ink/55'}`} title={last}>{last}</p>}
  </div>
 );
}

export default function LogsSection({onExpired}:{onExpired:()=>void}){
 const [data,setData]=useState<VaultLogSnapshot|null>(null);
 const [level,setLevel]=useState<VaultLogLevel|'all'>('all');
 const [queryInput,setQueryInput]=useState('');
 const [query,setQuery]=useState('');
 const [auto,setAuto]=useState(true);
 const [confirmClear,setConfirmClear]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [now,setNow]=useState(()=>Date.now());

 const load=useCallback(async(quiet=false)=>{
  if(!quiet)setBusy(true);
  try{
   const snap=await vaultApi.logs({level:level==='all'?undefined:level,q:query||undefined,limit:200});
   setData(snap);
   setError(null);
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{
   if(!quiet)setBusy(false);
  }
 },[level,query,onExpired]);

 useEffect(()=>{void load()},[load]);

 // Quietly re-poll so the tail and cron timers stay live.
 useEffect(()=>{
  if(!auto)return;
  const timer=setInterval(()=>{void load(true)},POLL_MS);
  return()=>clearInterval(timer);
 },[auto,load]);

 // Tick once a second so the relative times ("12s ago") advance smoothly.
 useEffect(()=>{
  const timer=setInterval(()=>setNow(Date.now()),1_000);
  return()=>clearInterval(timer);
 },[]);

 const submitSearch=(e:FormEvent)=>{
  e.preventDefault();
  setQuery(queryInput.trim());
 };

 const clearAll=async()=>{
  if(!confirmClear){setConfirmClear(true);return}
  setConfirmClear(false);
  setNotice(null);setError(null);
  try{
   await vaultApi.clearLogs();
   setNotice('The log tail was cleared.');
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 const counts=data?.counts;

 return(
  <Panel>
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h2 className="font-display text-2xl font-extrabold">Logs &amp; jobs</h2>
     <p className="mt-1 text-ink/65">A live tail of this server process — errors, warnings and job output — plus the status of the background crons. The buffer is in memory and resets when the server restarts.</p>
    </div>
    <div className="flex flex-wrap items-center gap-1.5">
     {counts&&<Chip tone={counts.error>0?'coral':'plain'}>{fmt(counts.error)} errors</Chip>}
     {counts&&<Chip tone="lav">{fmt(counts.warn)} warnings</Chip>}
     {counts&&<Chip tone="plain"><Activity size={12}/> {fmt(counts.info)} info</Chip>}
    </div>
   </div>

   {data&&(
    <p className="mt-2 text-xs font-bold text-ink/45">
     Uptime {Math.floor(data.uptimeSeconds/3600)}h {Math.floor((data.uptimeSeconds%3600)/60)}m {data.uptimeSeconds%60}s · since {new Date(data.startedAt).toLocaleString()}
    </p>
   )}

   <div className="mt-4 grid gap-3 sm:grid-cols-2">
    {data?data.crons.map(cron=><CronCard key={cron.name} cron={cron} now={now}/>):<p className="font-bold text-ink/60">Loading job status…</p>}
   </div>

   <div className="mt-6 flex flex-wrap items-center gap-1.5">
    {LEVEL_TABS.map(([value,label])=>(
     <MiniBtn key={value} tone={level===value?'ink':'white'} onClick={()=>setLevel(value)}>{label}</MiniBtn>
    ))}
    <MiniBtn onClick={()=>setAuto(v=>!v)}>{auto?'Auto on':'Auto off'}</MiniBtn>
   </div>

   <form onSubmit={submitSearch} className="mt-3 flex flex-wrap gap-2">
    <label className="min-w-0 flex-1">
     <span className="sr-only">Search logs</span>
     <input value={queryInput} onChange={e=>setQueryInput(e.target.value)} placeholder="Search messages or scope" className={inputCls}/>
    </label>
    <MiniBtn tone="ink" type="submit"><Search size={15}/> Search</MiniBtn>
    <MiniBtn disabled={busy} onClick={()=>void load()}><RefreshCw size={15} className={busy?'animate-spin':''}/> Refresh</MiniBtn>
    {query&&<MiniBtn onClick={()=>{setQueryInput('');setQuery('')}}>Clear</MiniBtn>}
   </form>

   {notice&&<div className="mt-4"><OkNote message={notice}/></div>}
   {error&&<div className="mt-4"><ErrorNote message={error}/></div>}

   <div className="mt-4 flex items-center justify-between gap-2">
    <p className="text-sm font-bold text-ink/50">{data?`${fmt(data.items.length)} shown${data.items.length>=200?' (latest 200)':''}`:''}</p>
    {confirmClear?(
     <span className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-bold">Clear the whole buffer?</span>
      <MiniBtn onClick={()=>setConfirmClear(false)}>Cancel</MiniBtn>
      <MiniBtn tone="coral" onClick={()=>void clearAll()}><Trash2 size={14}/> Clear</MiniBtn>
     </span>
    ):(
     <MiniBtn onClick={()=>setConfirmClear(true)}><Trash2 size={14}/> Clear logs</MiniBtn>
    )}
   </div>

   <div className="mt-3 space-y-2">
    {data&&data.items.length===0&&<Empty>No logs {level==='all'?'captured yet':`at ${level} level`}{query?' match that search':''}.</Empty>}
    <ul className="space-y-2">
     {data?.items.map(entry=>(
      <li key={entry.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl bg-cream px-4 py-3">
       <span className="text-xs font-bold tabular-nums text-ink/45">{new Date(entry.time).toLocaleTimeString()}</span>
       <Chip tone={LEVEL_META[entry.level].tone}>{LEVEL_META[entry.level].label}</Chip>
       <span className="rounded-md bg-ink/10 px-1.5 py-0.5 text-xs font-bold">{entry.scope}</span>
       <span className="min-w-0 flex-1 break-words font-mono text-sm">{entry.message}</span>
      </li>
     ))}
    </ul>
   </div>
  </Panel>
 );
}
