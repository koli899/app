import {and,desc,eq,isNull,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient,Transaction} from '../db';
import {adminOtps} from '../db/schema';
import type {AdminOtp} from '../db/schema';

/** Models (M in MVC): database access for control-room login codes only. */

export async function invalidateOpenOtps(email:string,client:DbClient=db):Promise<void>{
 await client.update(adminOtps).set({consumedAt:new Date()})
  .where(and(eq(adminOtps.email,email),isNull(adminOtps.consumedAt)));
}

export async function createOtp(
 data:{email:string;codeHash:string;expiresAt:Date},
 client:DbClient=db,
):Promise<AdminOtp>{
 const [row]=await client.insert(adminOtps).values(data).returning();
 return row;
}

export async function lockLatestOpenOtp(email:string,tx:Transaction):Promise<AdminOtp|undefined>{
 const [row]=await tx.select().from(adminOtps)
  .where(and(eq(adminOtps.email,email),isNull(adminOtps.consumedAt)))
  .orderBy(desc(adminOtps.createdAt))
  .limit(1)
  .for('update');
 return row;
}

export async function bumpOtpAttempts(id:string,tx:Transaction):Promise<AdminOtp|undefined>{
 const [row]=await tx.update(adminOtps)
  .set({attempts:sql`${adminOtps.attempts} + 1`})
  .where(eq(adminOtps.id,id))
  .returning();
 return row;
}

export async function consumeOtp(id:string,at=new Date(),client:DbClient=db):Promise<void>{
 await client.update(adminOtps).set({consumedAt:at}).where(eq(adminOtps.id,id));
}

/** Keeps the table tiny: codes older than two days are useless anyway. */
export async function pruneOldOtps(client:DbClient=db):Promise<void>{
 await client.delete(adminOtps).where(sql`${adminOtps.createdAt} < now() - interval '2 days'`);
}
