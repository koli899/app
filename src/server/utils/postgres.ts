interface PgLikeError{code?:unknown;constraint?:unknown;cause?:unknown}

/**
 * Reads the Postgres error code/constraint from an error, following Drizzle's
 * wrapper (`error.cause`) when present. Returns {} when it isn't a pg error.
 */
export function pgError(err:unknown):{code?:string;constraint?:string}{
 let current:unknown=err;
 for(let depth=0;depth<5&&current&&typeof current==='object';depth++){
  const e=current as PgLikeError;
  if(typeof e.code==='string')return{code:e.code,constraint:typeof e.constraint==='string'?e.constraint:undefined};
  current=e.cause;
 }
 return{};
}
