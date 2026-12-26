// Side effect: install the console capture before anything else logs.
import '../utils/logger';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {drizzle} from 'drizzle-orm/node-postgres';
import {Pool} from 'pg';
import * as schema from './schema';

// Server-side env: load .env when the variable is not already provided by the host.
const envFile=resolve(process.cwd(),'.env');
if(!process.env.DATABASE_URL&&existsSync(envFile))process.loadEnvFile(envFile);

const connectionString=process.env.DATABASE_URL;
if(!connectionString)throw new Error('DATABASE_URL is missing. Copy .env.example to .env and set it.');

function numberFromEnv(name:string,fallback:number){
 const value=Number(process.env[name]);
 return Number.isFinite(value)&&value>0?value:fallback;
}

// Reuse one pool across dev hot reloads so connections are not leaked.
// Pool sizes are tunable per instance; pair a bigger pool with PgBouncer (or a
// managed pooler) when many instances share one database.
const globalForDb=globalThis as unknown as {gkbPool?:Pool};
const pool=globalForDb.gkbPool??new Pool({
 connectionString,
 max:numberFromEnv('PG_POOL_MAX',20),
 idleTimeoutMillis:numberFromEnv('PG_POOL_IDLE_MS',30_000),
 connectionTimeoutMillis:numberFromEnv('PG_POOL_CONNECT_TIMEOUT_MS',5_000),
 maxUses:numberFromEnv('PG_POOL_MAX_USES',7_500),
});
pool.on('error',err=>console.error('[db] idle client error:',err.message));
if(process.env.NODE_ENV!=='production')globalForDb.gkbPool=pool;

/** Drizzle instance used by every model. Tables live in ./schema. */
export const db=drizzle(pool,{schema});
export {pool};

export type Transaction=Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Either the shared db or an open transaction; models accept this so controllers can group work. */
export type DbClient=typeof db|Transaction;

/** Runs `fn` inside a database transaction (commits on resolve, rolls back on throw). */
export function withTransaction<T>(fn:(tx:Transaction)=>Promise<T>):Promise<T>{
 return db.transaction(fn);
}

/** Returns true when PostgreSQL answers. Used by the health endpoint. */
export async function pingDatabase(){
 await pool.query('select 1');
}
