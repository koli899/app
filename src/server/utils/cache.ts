import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import Redis from 'ioredis';

/**
 * Shared cache layer backed by Redis.
 *
 * REDIS_URL is optional: when it is missing or Redis cannot be reached, the
 * same API falls back to a small in-process TTL cache so the app keeps working
 * instead of failing requests. Every helper swallows cache errors.
 */

const envFile=resolve(process.cwd(),'.env');
if(!process.env.REDIS_URL&&!process.env.KV_URL&&existsSync(envFile))process.loadEnvFile(envFile);

type MemoryEntry={value:string;expiresAt:number};
interface CacheState{redis:Redis|null;ready:boolean;warned:boolean;memory:Map<string,MemoryEntry>}

const MEMORY_LIMIT=5000;

// Kept on globalThis so dev hot reloads reuse the same client/connection instead of leaking one per reload.
const globalForCache=globalThis as unknown as {gkbCache?:CacheState};
const state=globalForCache.gkbCache??(globalForCache.gkbCache={redis:null,ready:false,warned:false,memory:new Map()});
const memory=state.memory;

function warn(err:unknown){
 if(state.warned)return;
 state.warned=true;
 console.warn('[cache] Redis unavailable, using in-memory cache:',err instanceof Error?err.message:err);
}

// REDIS_URL wins; Vercel KV / Upstash integrations also expose a TCP KV_URL.
const redisUrl=(process.env.REDIS_URL??process.env.KV_URL)?.trim();
if(redisUrl&&!state.redis){
 const client=new Redis(redisUrl,{
  lazyConnect:true,
  enableOfflineQueue:false,
  maxRetriesPerRequest:1,
  connectTimeout:2000,
  // Keep retrying quietly so the app upgrades back to Redis when it returns.
  retryStrategy:(times)=>Math.min(times*500,5000),
 });
 client.on('ready',()=>{state.ready=true});
 client.on('close',()=>{state.ready=false});
 client.on('end',()=>{state.ready=false});
 client.on('error',(err)=>{state.ready=false;warn(err)});
 void client.connect().catch(warn);
 state.redis=client;
}

const live=()=>state.redis&&state.ready?state.redis:null;

function pruneMemory(){
 const now=Date.now();
 for(const [key,entry] of memory){
  if(entry.expiresAt<=now)memory.delete(key);
 }
 while(memory.size>=MEMORY_LIMIT){
  const oldest=memory.keys().next().value;
  if(oldest===undefined)break;
  memory.delete(oldest);
 }
}

/** Reads a JSON value, or undefined when the key is absent/expired. */
export async function getJson<T>(key:string):Promise<T|undefined>{
 const client=live();
 if(client){
  try{
   const raw=await client.get(key);
   return raw===null?undefined:JSON.parse(raw) as T;
  }catch(err){warn(err)}
 }
 const entry=memory.get(key);
 if(!entry)return undefined;
 if(entry.expiresAt<=Date.now()){
  memory.delete(key);
  return undefined;
 }
 try{return JSON.parse(entry.value) as T}catch{return undefined}
}

/** Stores a JSON value for `ttlSeconds`. */
export async function setJson(key:string,value:unknown,ttlSeconds:number):Promise<void>{
 let raw:string;
 try{raw=JSON.stringify(value)}catch{return}
 const ttl=Math.max(1,Math.floor(ttlSeconds));
 const client=live();
 if(client){
  try{
   await client.set(key,raw,'EX',ttl);
   return;
  }catch(err){warn(err)}
 }
 if(memory.size>=MEMORY_LIMIT)pruneMemory();
 memory.set(key,{value:raw,expiresAt:Date.now()+ttl*1000});
}

/** Deletes a key from both Redis and the in-memory fallback. */
export async function del(key:string):Promise<void>{
 memory.delete(key);
 const client=live();
 if(client){
  try{await client.del(key)}catch(err){warn(err)}
 }
}

/** Deletes several keys; used to invalidate related cache entries. */
export async function delKeys(keys:string[]):Promise<void>{
 if(!keys.length)return;
 for(const key of keys)memory.delete(key);
 const client=live();
 if(client){
  try{await client.del(...keys)}catch(err){warn(err)}
 }
}

/** Fixed-window counter used by the rate limiter. Returns the new count. */
export async function incrementCounter(key:string,windowSeconds:number):Promise<number>{
 const client=live();
 if(client){
  try{
   const count=await client.incr(key);
   if(count===1)await client.expire(key,windowSeconds);
   return count;
  }catch(err){warn(err)}
 }
 const now=Date.now();
 const entry=memory.get(key);
 if(!entry||entry.expiresAt<=now){
  if(memory.size>=MEMORY_LIMIT)pruneMemory();
  memory.set(key,{value:'1',expiresAt:now+windowSeconds*1000});
  return 1;
 }
 const count=Number(entry.value)+1;
 memory.set(key,{value:String(count),expiresAt:entry.expiresAt});
 return count;
}

export function cacheBackend():'redis'|'memory'{
 return live()?'redis':'memory';
}
