import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {Search,Trash2} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultDeletedAccountItem} from '../../services/vault';
import {Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,Pager,errText,fmt,fmtDate,inputCls,isAuthError} from './shared';

/**
 * Churn log: every email that ever deleted its account. The player's data is
 * gone; only the username + email stay here so the owner can see who left.
 * An admin can forget an entry for good, or clear the whole row.
 */
export default function DeletedAccountsSection({onExpired}:{onExpired:()=>void}){
 const [queryInput,setQueryInput]=useState('');
 const [query,setQuery]=useState('');
 const [page,setPage]=useState(1);
 const [list,setList]=useState<{items:VaultDeletedAccountItem[];total:number;page:number;pages:number;limit:number}|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [confirmKey,setConfirmKey]=useState<string|null>(null);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{setList(await vaultApi.deletedAccounts({q:query,page,limit:20}))}
  catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setBusy(false)}
 },[query,page,onExpired]);

 useEffect(()=>{void load()},[load]);

 const submitSearch=(e:FormEvent)=>{
  e.preventDefault();
  setPage(1);
  setQuery(queryInput.trim());
 };

 const forget=async(item:VaultDeletedAccountItem)=>{
  if(confirmKey!==item.id){setConfirmKey(item.id);return}
  setConfirmKey(null);setError(null);setNotice(null);
  try{
   await vaultApi.deleteDeletedAccount(item.id);
   setNotice(`${item.email} was removed from the log.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 return(
  <Panel>
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h2 className="font-display text-2xl font-extrabold">Deleted accounts</h2>
     <p className="mt-1 text-ink/65">Every email that ever deleted its account. The player's stats are gone — only the username and email stay here, so you can tell who left.</p>
    </div>
    <Chip tone="coral">Churn log</Chip>
   </div>

   <form onSubmit={submitSearch} className="mt-3 flex flex-wrap gap-2">
    <label className="min-w-0 flex-1">
     <span className="sr-only">Search deleted accounts</span>
     <input value={queryInput} onChange={e=>setQueryInput(e.target.value)} placeholder="Search username or email" className={inputCls}/>
    </label>
    <MiniBtn tone="ink" type="submit"><Search size={15}/> Search</MiniBtn>
    {query&&<MiniBtn onClick={()=>{setQueryInput('');setQuery('');setPage(1)}}>Clear</MiniBtn>}
   </form>

   {notice&&<div className="mt-4"><OkNote message={notice}/></div>}
   {error&&<div className="mt-4"><ErrorNote message={error}/></div>}

   <div className="mt-4 space-y-2">
    {busy&&!list&&<p className="font-bold text-ink/60">Loading the log…</p>}
    {list&&list.items.length===0&&<Empty>No deleted accounts{query?' match that search':' yet'}.</Empty>}
    {list?.items.map(item=>(
     <div key={item.id} className="rounded-2xl bg-cream px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
       <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{item.username||'No profile'}</p>
        <p className="truncate text-sm text-ink/60">{item.email}</p>
        <p className="mt-0.5 text-xs font-bold text-ink/50">
         {item.deletionCount>1?`deleted ${item.deletionCount} times · last `:'deleted '}{fmtDate(item.lastDeletedAt)}
         {item.deletionCount>1&&<span> · first {fmtDate(item.firstDeletedAt)}</span>}
        </p>
       </div>
       {item.deletionCount>1&&<Chip tone="lav">{item.deletionCount}×</Chip>}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
       {confirmKey===item.id?(
        <>
         <span className="text-xs font-bold">Forget this email for good?</span>
         <MiniBtn onClick={()=>setConfirmKey(null)}>Cancel</MiniBtn>
         <MiniBtn tone="coral" onClick={()=>void forget(item)}><Trash2 size={14}/> Delete</MiniBtn>
        </>
       ):(
        <MiniBtn tone="coral" onClick={()=>void forget(item)}><Trash2 size={14}/> Delete</MiniBtn>
       )}
      </div>
     </div>
    ))}
   </div>
   {list&&<Pager page={list.page} pages={list.pages} onPage={setPage}/>}
   {list&&<p className="mt-3 text-sm font-bold text-ink/50">{fmt(list.total)} deleted account{list.total===1?'':'s'} total</p>}
  </Panel>
 );
}
