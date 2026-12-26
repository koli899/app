import {eq} from 'drizzle-orm';
import {DEFAULT_CANDLE_RULES,type CandleRules} from '../../utils/candles';
import {db} from '../db';
import type {DbClient} from '../db';
import {candleSettings} from '../db/schema';
import type {CandleSettingsRow} from '../db/schema';

/**
 * Global candle rules (one row). Cached in memory for a short window so the hot
 * read paths skip a round trip; the cache is refreshed on every owner edit.
 */

const KEY='default';
const CACHE_TTL_MS=15_000;

interface RulesCache{rules:CandleRules;loadedAt:number}
const globalForRules=globalThis as unknown as {gkbCandleRules?:RulesCache};

/** Last known rules; falls back to the shipped defaults until the first load. */
export function currentCandleRules():CandleRules{
 return globalForRules.gkbCandleRules?.rules??DEFAULT_CANDLE_RULES;
}

async function readRow(client:DbClient):Promise<CandleSettingsRow|undefined>{
 const [row]=await client.select().from(candleSettings).where(eq(candleSettings.key,KEY)).limit(1);
 return row;
}

/** Reads the single settings row, creating it with defaults when it is missing. */
export async function ensureCandleSettings(client:DbClient=db):Promise<CandleSettingsRow>{
 const existing=await readRow(client);
 if(existing)return existing;
 await client.insert(candleSettings).values({key:KEY}).onConflictDoNothing();
 return(await readRow(client))!;
}

/** Rules for the hot paths: cached briefly, refreshed from the database when stale. */
export async function loadCandleRules(force=false,client:DbClient=db):Promise<CandleRules>{
 const cached=globalForRules.gkbCandleRules;
 if(!force&&cached&&Date.now()-cached.loadedAt<CACHE_TTL_MS)return cached.rules;
 const row=await ensureCandleSettings(client);
 const rules:CandleRules={maxCandles:row.maxCandles,refillSeconds:row.refillSeconds};
 globalForRules.gkbCandleRules={rules,loadedAt:Date.now()};
 return rules;
}

/** Owner edit: writes the row and refreshes the cache right away. */
export async function updateCandleSettings(patch:{maxCandles?:number;refillSeconds?:number},client:DbClient=db):Promise<CandleSettingsRow>{
 await ensureCandleSettings(client);
 const set:{maxCandles?:number;refillSeconds?:number;updatedAt:Date}={updatedAt:new Date()};
 if(typeof patch.maxCandles==='number')set.maxCandles=patch.maxCandles;
 if(typeof patch.refillSeconds==='number')set.refillSeconds=patch.refillSeconds;
 const [row]=await client.update(candleSettings).set(set).where(eq(candleSettings.key,KEY)).returning();
 globalForRules.gkbCandleRules={rules:{maxCandles:row.maxCandles,refillSeconds:row.refillSeconds},loadedAt:Date.now()};
 return row;
}
