import * as achievementsModel from '../models/achievements.model';
import type {AchievementView} from '../models/achievements.model';
import * as badgesModel from '../models/badges.model';
import * as usersModel from '../models/users.model';
import {adminDenied,isAdminRequest} from '../utils/admin';
import {pgError} from '../utils/postgres';
import {getSessionUserId} from '../utils/session';

const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BADGE_ID_RE=/^[a-z0-9_]{2,32}$/;

function jsonError(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

function jsonData(data:unknown,status=200){
 return Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
}

function publicAchievement(userId:string,row:AchievementView){
 return{
  userId,badgeId:row.badgeId,emoji:row.emoji,name:row.name,description:row.description,
  unlockedAt:row.unlockedAt.toISOString(),
 };
}

/** Session user id, verified against the users table. */
async function sessionUserId(request:Request):Promise<string|null>{
 const id=getSessionUserId(request);
 if(!id)return null;
 const user=await usersModel.findUserById(id);
 return user?id:null;
}

/**
 * Picks the user whose achievements are being read.
 * - Players always read their own.
 * - Admins may pass ?userId=<uuid> to read another player's.
 */
async function readTarget(request:Request){
 const admin=isAdminRequest(request);
 const own=await sessionUserId(request);
 const query=new URL(request.url).searchParams.get('userId')?.trim()??'';
 if(query){
  if(!admin)return{error:jsonError(403,'form','You do not have permission to view that.')};
  if(!UUID_RE.test(query))return{error:jsonError(400,'userId','Send a valid user id.')};
  const user=await usersModel.findUserById(query);
  if(!user)return{error:jsonError(404,'userId','That player does not exist.')};
  return{userId:query,admin};
 }
 if(own)return{userId:own,admin};
 if(admin)return{error:jsonError(400,'userId','Send a userId to view achievements.')};
 return{error:jsonError(401,'form','Log in with Google to continue.')};
}

async function parseBody(request:Request):Promise<{body?:Record<string,unknown>;error?:Response}>{
 let payload:unknown;
 try{payload=await request.json()}
 catch{return{error:jsonError(400,'form','Send a JSON body.')}}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)){
  return{error:jsonError(400,'form','Send a JSON body.')}
 }
 return{body:payload as Record<string,unknown>};
}

/** Reads an optional ISO date; returns null when the value is not a valid date string. */
function readDate(value:unknown):Date|null{
 if(typeof value!=='string')return null;
 const date=new Date(value);
 return Number.isNaN(date.getTime())?null:date;
}

/**
 * Achievements controller (unlocked badges).
 * Users: GET only, always their own achievements.
 * Admins (ADMIN_API_KEY): grant, update and revoke any player's achievements.
 */
export const achievementsController={
 /** GET /api/achievements — unlocked achievements (own, or ?userId= for admins). */
 async list(request:Request){
  const target=await readTarget(request);
  if('error' in target)return target.error;
  try{
   const rows=await achievementsModel.listUserAchievements(target.userId);
   return jsonData({achievements:rows.map(row=>publicAchievement(target.userId,row))});
  }catch(err){
   console.error('[achievements] could not load achievements:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not load achievements. Try again.');
  }
 },

 /** GET /api/achievements/:badgeId — one unlocked achievement. */
 async get(request:Request,badgeId:string){
  const target=await readTarget(request);
  if('error' in target)return target.error;
  if(!BADGE_ID_RE.test(badgeId))return jsonError(400,'badgeId','Send a valid badge id.');
  try{
   const row=await achievementsModel.findUserAchievement(target.userId,badgeId);
   if(!row)return jsonError(404,'form','That achievement is not unlocked.');
   return jsonData({achievement:publicAchievement(target.userId,row)});
  }catch(err){
   console.error('[achievements] could not load achievement:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not load the achievement. Try again.');
  }
 },

 /** POST /api/achievements — admin grants a badge to a player. */
 async create(request:Request){
  if(!isAdminRequest(request))return adminDenied();
  const parsed=await parseBody(request);
  if(parsed.error)return parsed.error;
  const source=parsed.body!;
  const userId=typeof source.userId==='string'?source.userId.trim():'';
  const badgeId=typeof source.badgeId==='string'?source.badgeId.trim():'';
  if(!UUID_RE.test(userId))return jsonError(400,'userId','Send a valid user id.');
  if(!BADGE_ID_RE.test(badgeId))return jsonError(400,'badgeId','Send a valid badge id.');
  const unlockedAt=source.unlockedAt===undefined?new Date():readDate(source.unlockedAt);
  if(!unlockedAt)return jsonError(400,'unlockedAt','Send a valid ISO date for unlockedAt.');

  try{
   if(!await usersModel.findUserById(userId))return jsonError(404,'userId','That player does not exist.');
   if(!await badgesModel.findBadgeById(badgeId))return jsonError(404,'badgeId','That badge does not exist.');
   await achievementsModel.createUserAchievement({userId,badgeId,unlockedAt});
   const row=await achievementsModel.findUserAchievement(userId,badgeId);
   return jsonData({achievement:publicAchievement(userId,row!)},201);
  }catch(err){
   if(pgError(err).code==='23505')return jsonError(409,'badgeId','That player already has this achievement.');
   console.error('[achievements] could not grant achievement:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not grant the achievement. Try again.');
  }
 },

 /** PATCH|PUT /api/achievements/:userId/:badgeId — admin changes the unlock date. */
 async update(request:Request,userId:string,badgeId:string){
  if(!isAdminRequest(request))return adminDenied();
  if(!UUID_RE.test(userId))return jsonError(400,'userId','Send a valid user id.');
  if(!BADGE_ID_RE.test(badgeId))return jsonError(400,'badgeId','Send a valid badge id.');
  const parsed=await parseBody(request);
  if(parsed.error)return parsed.error;
  const unlockedAt=readDate(parsed.body!.unlockedAt);
  if(!unlockedAt)return jsonError(400,'unlockedAt','Send a valid ISO date for unlockedAt.');
  try{
   const row=await achievementsModel.updateUserAchievement(userId,badgeId,unlockedAt);
   if(!row)return jsonError(404,'form','That achievement does not exist.');
   const detailed=await achievementsModel.findUserAchievement(userId,badgeId);
   return jsonData({achievement:publicAchievement(userId,detailed!)});
  }catch(err){
   console.error('[achievements] could not update achievement:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not update the achievement. Try again.');
  }
 },

 /** DELETE /api/achievements/:userId/:badgeId — admin revokes an achievement. */
 async remove(request:Request,userId:string,badgeId:string){
  if(!isAdminRequest(request))return adminDenied();
  if(!UUID_RE.test(userId))return jsonError(400,'userId','Send a valid user id.');
  if(!BADGE_ID_RE.test(badgeId))return jsonError(400,'badgeId','Send a valid badge id.');
  try{
   const deleted=await achievementsModel.deleteUserAchievement(userId,badgeId);
   if(!deleted)return jsonError(404,'form','That achievement does not exist.');
   return jsonData({ok:true});
  }catch(err){
   console.error('[achievements] could not revoke achievement:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not revoke the achievement. Try again.');
  }
 },
};
