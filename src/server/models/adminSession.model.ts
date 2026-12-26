import {and,eq,isNull,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient} from '../db';
import {adminSessions} from '../db/schema';
import type {AdminSession} from '../db/schema';

/** Models (M in MVC): database access for control-room sessions. */

export async function createSession(
 data:{email:string;expiresAt:Date},
 client:DbClient=db,
):Promise<AdminSession>{
 const [row]=await client.insert(adminSessions).values(data).returning();
 return row;
}

export async function findActiveSession(id:string,email:string,client:DbClient=db):Promise<AdminSession|undefined>{
 const [row]=await client.select().from(adminSessions)
  .where(and(
   eq(adminSessions.id,id),
   eq(adminSessions.email,email),
   isNull(adminSessions.revokedAt),
   sql`${adminSessions.expiresAt} > now()`,
  ))
  .limit(1);
 return row;
}

export async function revokeSession(id:string,email:string,client:DbClient=db):Promise<void>{
 await client.update(adminSessions).set({revokedAt:new Date()})
  .where(and(eq(adminSessions.id,id),eq(adminSessions.email,email),isNull(adminSessions.revokedAt)));
}

/** Keeps the table small: expired sessions older than a day are deleted. */
export async function pruneOldSessions(client:DbClient=db):Promise<void>{
 await client.delete(adminSessions).where(sql`${adminSessions.expiresAt} < now() - interval '1 day'`);
}
