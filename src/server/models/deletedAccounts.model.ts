import {eq,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient} from '../db';
import {deletedAccounts,users} from '../db/schema';

/**
 * Models (M in MVC): database access for account deletion.
 *
 * The churn log lives in the `deleted_accounts` table; the write is done with
 * raw SQL because the uniqueness rule is on `lower(email)`, which an
 * expression-based ON CONFLICT target handles cleanly.
 */

/**
 * Permanently deletes a player's account in one transaction.
 *
 * The username + email are recorded in `deleted_accounts` first (upserted by
 * lower(email), so a repeat deletion just bumps the counter), then the `users`
 * row is removed. Every other table references `users.id` with ON DELETE
 * CASCADE, so the player's stats, progress, badges and candles go with it.
 *
 * Returns false when the user no longer exists.
 */
export async function deleteAccount(userId:string):Promise<boolean>{
 return db.transaction(async(tx)=>{
  const [user]=await tx.select().from(users).where(eq(users.id,userId)).limit(1);
  if(!user)return false;

  await tx.execute(sql`
   insert into deleted_accounts (username, email)
   values (${user.username}, ${user.email})
   on conflict (lower(email)) do update
     set username = excluded.username,
         deletion_count = deleted_accounts.deletion_count + 1,
         last_deleted_at = now()
  `);

  await tx.delete(users).where(eq(users.id,userId));
  return true;
 });
}

/** ---- Admin (control room) ---- */

export interface VaultDeletedAccountQuery{query:string;page:number;limit:number}

export interface VaultDeletedAccountRow{
 id:string;username:string|null;email:string;deletionCount:number;
 firstDeletedAt:Date;lastDeletedAt:Date;
}

/** Paginated churn log, newest deletion first, with an optional name/email search. */
export async function listDeletedAccounts(query:VaultDeletedAccountQuery,client:DbClient=db):Promise<{rows:VaultDeletedAccountRow[];total:number}>{
 const q=query.query.trim().toLowerCase();
 const where=q
  ?sql`where (strpos(lower(coalesce(username,'')), ${q}) > 0 or strpos(lower(email), ${q}) > 0)`
  :sql``;
 const offset=(query.page-1)*query.limit;
 const [countRes,rowsRes]=await Promise.all([
  client.execute<{total:number}>(sql`select count(*)::int as total from deleted_accounts ${where}`),
  client.execute<{id:string;username:string|null;email:string;deletion_count:number;first_deleted_at:Date;last_deleted_at:Date}>(sql`
   select id, username, email, deletion_count, first_deleted_at, last_deleted_at
   from deleted_accounts
   ${where}
   order by last_deleted_at desc, id desc
   limit ${query.limit} offset ${offset}
  `),
 ]);
 return{
  total:countRes.rows[0]?.total??0,
  rows:rowsRes.rows.map(row=>({
   id:row.id,username:row.username,email:row.email,deletionCount:row.deletion_count,
   firstDeletedAt:new Date(row.first_deleted_at),lastDeletedAt:new Date(row.last_deleted_at),
  })),
 };
}

/** Removes one row from the churn log (the email is forgotten for good). */
export async function deleteDeletedAccount(id:string,client:DbClient=db):Promise<boolean>{
 const rows=await client.delete(deletedAccounts).where(eq(deletedAccounts.id,id)).returning({id:deletedAccounts.id});
 return rows.length>0;
}
