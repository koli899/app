/**
 * Live status for the in-process crons, read by the control room's Logs tab.
 *
 * Entries live on `globalThis` so dev hot reloads keep the counters, and the
 * jobs update them through the helpers below. Timing is wall-clock based, which
 * is fine for a status panel.
 */

export interface CronStatus{
 name:string;
 label:string;
 intervalMs:number;
 enabled:boolean;
 running:boolean;
 runs:number;
 failures:number;
 lastRunAt:string|null;
 lastDurationMs:number|null;
 nextRunAt:string|null;
 lastResult:string|null;
 lastError:string|null;
}

interface CronEntry{
 name:string;label:string;intervalMs:number;enabled:boolean;running:boolean;
 runs:number;failures:number;lastRunAt:number|null;lastDurationMs:number|null;
 lastResult:string|null;lastError:string|null;
}

const globalForCron=globalThis as unknown as {gkbCronRegistry?:Map<string,CronEntry>};
const registry=globalForCron.gkbCronRegistry??(globalForCron.gkbCronRegistry=new Map<string,CronEntry>());

/** Registers (or refreshes) a cron's metadata; safe to call on every boot. */
export function registerCron(meta:{name:string;label:string;intervalMs:number}){
 const current=registry.get(meta.name);
 if(current){current.label=meta.label;current.intervalMs=meta.intervalMs;return}
 registry.set(meta.name,{
  name:meta.name,label:meta.label,intervalMs:meta.intervalMs,enabled:false,running:false,
  runs:0,failures:0,lastRunAt:null,lastDurationMs:null,lastResult:null,lastError:null,
 });
}

/** Marks whether the in-process timer is currently scheduled. */
export function setCronEnabled(name:string,enabled:boolean){
 const entry=registry.get(name);
 if(entry)entry.enabled=enabled;
}

/** Marks a pass as in flight (so the panel can show "Running"). */
export function setCronRunning(name:string,running:boolean){
 const entry=registry.get(name);
 if(entry)entry.running=running;
}

/** Records the outcome of one pass: bumps counters and timestamps. */
export function recordCronRun(name:string,outcome:{durationMs:number;result?:string;error?:string}){
 const entry=registry.get(name);
 if(!entry)return;
 entry.runs+=1;
 entry.running=false;
 entry.lastRunAt=Date.now();
 entry.lastDurationMs=outcome.durationMs;
 if(outcome.error){
  entry.failures+=1;
  entry.lastError=outcome.error;
 }else{
  entry.lastError=null;
  entry.lastResult=outcome.result??null;
 }
}

/** Snapshot of every registered cron, for the API. */
export function cronStatus():CronStatus[]{
 const now=Date.now();
 return [...registry.values()].map(entry=>({
  name:entry.name,label:entry.label,intervalMs:entry.intervalMs,enabled:entry.enabled,running:entry.running,
  runs:entry.runs,failures:entry.failures,
  lastRunAt:entry.lastRunAt?new Date(entry.lastRunAt).toISOString():null,
  lastDurationMs:entry.lastDurationMs,
  nextRunAt:entry.enabled?new Date((entry.lastRunAt??now)+entry.intervalMs).toISOString():null,
  lastResult:entry.lastResult,lastError:entry.lastError,
 }));
}
