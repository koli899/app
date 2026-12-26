import {eq} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient} from '../db';
import {badges,userAchievements} from '../db/schema';
import type {Badge,NewBadge} from '../db/schema';

/** Models (M in MVC): database access for badge definitions and unlocked badges. */

export async function listBadges(client:DbClient=db):Promise<Badge[]>{
 return client.select().from(badges).orderBy(badges.id);
}

export async function findBadgeById(id:string,client:DbClient=db):Promise<Badge|undefined>{
 const [row]=await client.select().from(badges).where(eq(badges.id,id)).limit(1);
 return row;
}

export async function createBadge(data:NewBadge,client:DbClient=db):Promise<Badge>{
 const [row]=await client.insert(badges).values(data).returning();
 return row;
}

export async function updateBadge(
 id:string,
 data:Partial<Omit<NewBadge,'id'>>,
 client:DbClient=db,
):Promise<Badge|undefined>{
 const [row]=await client.update(badges).set({...data,updatedAt:new Date()}).where(eq(badges.id,id)).returning();
 return row;
}

export async function deleteBadge(id:string,client:DbClient=db):Promise<boolean>{
 const rows=await client.delete(badges).where(eq(badges.id,id)).returning({id:badges.id});
 return rows.length>0;
}

/** Unlocked badges for a user, including when each was unlocked. */
export async function listUnlockedBadges(
 userId:string,
 client:DbClient=db,
):Promise<{badgeId:string;unlockedAt:Date}[]>{
 return client.select({badgeId:userAchievements.badgeId,unlockedAt:userAchievements.unlockedAt})
  .from(userAchievements)
  .where(eq(userAchievements.userId,userId));
}
