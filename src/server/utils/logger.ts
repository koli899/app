/**
 * In-process log tail for the owner control room.
 *
 * The app logs with `console.error` / `console.warn` / `console.log`. At import
 * time we wrap those methods so every line also lands in a small per-level ring
 * buffer, keeping the newest entries. The Vault "Logs" tab reads a snapshot;
 * the buffer is per-process and cleared on restart (a live tail, not storage).
 */

export type LogLevel='error'|'warn'|'info';

export interface LogEntry{
 id:number;
 level:LogLevel;
 scope:string;
 message:string;
 time:string;
}

export interface LogCounts{error:number;warn:number;info:number;total:number}

export interface LogSnapshot{
 startedAt:string;
 uptimeSeconds:number;
 counts:LogCounts;
 items:LogEntry[];
}

const MAX:Record<LogLevel,number>={error:300,warn:200,info:400};
const LEVELS:LogLevel[]=['error','warn','info'];

interface LogState{
 startedAt:number;
 seq:number;
 buffers:Record<LogLevel,LogEntry[]>;
 patched:boolean;
}
const globalForLog=globalThis as unknown as {gkbLog?:LogState};
const state=globalForLog.gkbLog??(globalForLog.gkbLog={
 startedAt:Date.now(),
 seq:0,
 buffers:{error:[],warn:[],info:[]},
 patched:false,
});

/** Splits a raw "[scope] rest" console line into its parts. */
function splitScope(text:string){
 const match=/^\[([^\]]{1,40})\]\s*([\s\S]*)$/.exec(text);
 return match?{scope:match[1],message:match[2]||text}:{scope:'app',message:text};
}

function toText(args:unknown[]):string{
 if(args.length===0)return'';
 return args.map(arg=>{
  if(typeof arg==='string')return arg;
  if(arg instanceof Error)return arg.stack??arg.message;
  try{const json=JSON.stringify(arg);return json===undefined?String(arg):json}
  catch{return String(arg)}
 }).join(' ');
}

// Noise from the runtime itself, never the app.
const IGNORE=[/^\[vite\]/,/^\[vite:/,/^\(node:/,/^\s*$/];

/** Stores one entry and returns the stored row. */
export function log(level:LogLevel,scope:string,message:string):LogEntry{
 const entry:LogEntry={
  id:++state.seq,
  level,
  scope:(scope.trim()||'app').slice(0,40),
  message:message.slice(0,4000),
  time:new Date().toISOString(),
 };
 const buffer=state.buffers[level];
 buffer.push(entry);
 if(buffer.length>MAX[level])buffer.splice(0,buffer.length-MAX[level]);
 return entry;
}

/** Explicit logging for the code that does not go through `console`. */
export const logger={
 error:(scope:string,message:string)=>log('error',scope,message),
 warn:(scope:string,message:string)=>log('warn',scope,message),
 info:(scope:string,message:string)=>log('info',scope,message),
};

const CONSOLE_LEVELS:Record<'error'|'warn'|'log',LogLevel>={error:'error',warn:'warn',log:'info'};

function installConsolePatch(){
 if(state.patched)return;
 state.patched=true;
 const target=console as unknown as Record<string,(...args:unknown[])=>void>;
 for(const method of Object.keys(CONSOLE_LEVELS) as ('error'|'warn'|'log')[]){
  const original=target[method].bind(console);
  target[method]=(...args:unknown[])=>{
   original(...args);
   const text=toText(args);
   if(IGNORE.some(pattern=>pattern.test(text)))return;
   const{scope,message}=splitScope(text);
   log(CONSOLE_LEVELS[method],scope,message);
  };
 }
}
installConsolePatch();

/** Merged, newest-first tail with optional level, scope and text filters. */
export function snapshot(opts:{level?:LogLevel;scope?:string;q?:string;limit?:number}={}):LogSnapshot{
 const limit=Math.max(1,Math.min(500,opts.limit??200));
 const scope=opts.scope?.trim().toLowerCase();
 const q=opts.q?.trim().toLowerCase();
 let items:LogEntry[]=[];
 for(const level of opts.level?[opts.level]:LEVELS)items=items.concat(state.buffers[level]);
 if(scope)items=items.filter(entry=>entry.scope.toLowerCase().includes(scope));
 if(q)items=items.filter(entry=>entry.message.toLowerCase().includes(q)||entry.scope.toLowerCase().includes(q));
 items.sort((a,b)=>b.id-a.id);
 return{
  startedAt:new Date(state.startedAt).toISOString(),
  uptimeSeconds:Math.round((Date.now()-state.startedAt)/1000),
  counts:{
   error:state.buffers.error.length,
   warn:state.buffers.warn.length,
   info:state.buffers.info.length,
   total:state.buffers.error.length+state.buffers.warn.length+state.buffers.info.length,
  },
  items:items.slice(0,limit),
 };
}

/** Empties every buffer (the live tail starts again from here). */
export function clearLogs(){
 state.buffers.error.length=0;
 state.buffers.warn.length=0;
 state.buffers.info.length=0;
}
