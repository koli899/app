/** Candle (energy) rules shared by the server and the UI. */

/** Built-in defaults: used before the owner's stored settings load, and as a fallback. */
export const MAX_CANDLES=3;
export const CANDLE_REFILL_SECONDS=15*60;

/** Effective candle rules: how many fit and how long one candle takes to relight. */
export interface CandleRules{
 maxCandles:number;
 refillSeconds:number;
}

/** The rules the app ships with (the owner can change them from the Vault). */
export const DEFAULT_CANDLE_RULES:CandleRules={maxCandles:MAX_CANDLES,refillSeconds:CANDLE_REFILL_SECONDS};

/** Guard rails for the owner-editable settings and per-player overrides. */
export const CANDLE_MAX_CANDLES_LIMIT=20;
export const CANDLE_REFILL_MIN_MINUTES=1;
export const CANDLE_REFILL_MAX_MINUTES=1440;

/** Public candle state returned by /api/candles and /api/stats/start. */
export interface CandleState{
 candles:number;
 max:number;
 refillSeconds:number;
 /** ISO timestamp when the next candle lights, or null when all candles are full. */
 nextRefillAt:string|null;
 secondsToNext:number|null;
}

/** mm:ss countdown for the next candle (e.g. 12:34). */
export function formatCandleCountdown(totalSeconds:number){
 const seconds=Math.max(0,Math.ceil(totalSeconds));
 return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
}
