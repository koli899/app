import {and,eq} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient} from '../db';
import {badges,userAchievements} from '../db/schema';

/** Models (M in MVC): database access for unlocked achievements (user_achievements). */

export interface AchievementView{
 badgeId:string;emoji:string;name:string;description:string;unlockedAt:Date;
}

const details={
 badgeId:userAchievements.badgeId,
 unlockedAt:userAchievements.unlockedAt,
 emoji:badges.emoji,
 name:badges.name,
 description:badges.description,
};

export async function listUserAchievements(userId:string,client:DbClient=db):Promise<AchievementView[]>{
 return client.select(details).from(userAchievements)
  .innerJoin(badges,eq(userAchievements.badgeId,badges.id))
  .where(eq(userAchievements.userId,userId))
  .orderBy(badges.id);
}

export async function findUserAchievement(
 userId:string,
 badgeId:string,
 client:DbClient=db,
):Promise<AchievementView|undefined>{
 const [row]=await client.select(details).from(userAchievements)
  .innerJoin(badges,eq(userAchievements.badgeId,badges.id))
  .where(and(eq(userAchievements.userId,userId),eq(userAchievements.badgeId,badgeId)))
  .limit(1);
 return row;
}

export async function createUserAchievement(
 data:{userId:string;badgeId:string;unlockedAt:Date},
 client:DbClient=db,
):Promise<{userId:string;badgeId:string;unlockedAt:Date}>{
 const [row]=await client.insert(userAchievements).values(data)
  .returning({userId:userAchievements.userId,badgeId:userAchievements.badgeId,unlockedAt:userAchievements.unlockedAt});
 return row;
}

export async function updateUserAchievement(
 userId:string,
 badgeId:string,
 unlockedAt:Date,
 client:DbClient=db,
):Promise<{userId:string;badgeId:string;unlockedAt:Date}|undefined>{
 const [row]=await client.update(userAchievements).set({unlockedAt})
  .where(and(eq(userAchievements.userId,userId),eq(userAchievements.badgeId,badgeId)))
  .returning({userId:userAchievements.userId,badgeId:userAchievements.badgeId,unlockedAt:userAchievements.unlockedAt});
 return row;
}

export async function deleteUserAchievement(userId:string,badgeId:string,client:DbClient=db):Promise<boolean>{
 const rows=await client.delete(userAchievements)
  .where(and(eq(userAchievements.userId,userId),eq(userAchievements.badgeId,badgeId)))
  .returning({badgeId:userAchievements.badgeId});
 return rows.length>0;
}
