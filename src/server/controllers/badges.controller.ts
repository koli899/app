import {timingSafeEqual} from 'node:crypto';
import {authConfig} from '../config/auth';
import type {Badge,BadgeMetric} from '../db/schema';
import {BADGE_METRICS} from '../db/schema';
import * as badgesModel from '../models/badges.model';
import * as usersModel from '../models/users.model';
import {pgError} from '../utils/postgres';
import {getSessionUserId} from '../utils/session';

const METRIC_SET=new Set<string>(BADGE_METRICS);
const MAX_NUMBER=1_000_000;
const ID_RE=/^[a-z0-9_]{2,32}$/;

interface BadgeFields{
 name:string;description:string;emoji:string;metric:BadgeMetric;threshold:number;minGames:number;
}
type FieldError={field:string;message:string};

function jsonError(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

function jsonData(data:unknown,status=200){
 return Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
}

function timingSafeText(a:string,b:string){
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&timingSafeEqual(x,y);
}

function adminKeyFrom(request:Request){
 const header=request.headers.get('x-admin-key')?.trim();
 if(header)return header;
 const auth=request.headers.get('authorization');
 return auth?.toLowerCase().startsWith('bearer ')?auth.slice(7).trim():'';
}

let warnedMissingKey=false;
/** Write methods are admin-only, using the ADMIN_API_KEY (x-admin-key or Bearer). */
function isAdmin(request:Request){
 const key=authConfig.adminApiKey;
 if(!key){
  if(!warnedMissingKey){
   warnedMissingKey=true;
   console.error('[badges] ADMIN_API_KEY is not set. Badge create/update/delete are disabled.');
  }
  return false;
 }
 const given=adminKeyFrom(request);
 return Boolean(given)&&timingSafeText(given,key);
}

function adminDenied(){
 return jsonError(403,'form','You do not have permission to change badges.');
}

/** Read methods: any signed-in player, or an admin key (unlocked flags need a player). */
async function viewer(request:Request){
 const admin=isAdmin(request);
 const userId=getSessionUserId(request);
 if(userId){
  const user=await usersModel.findUserById(userId);
  if(user)return{userId:user.id,admin};
 }
 return admin?{userId:null,admin:true}:null;
}

function readText(value:unknown,field:string,min:number,max:number):{value?:string;error?:FieldError}{
 if(typeof value!=='string')return{error:{field,message:`${field} must be text.`}};
 const text=value.trim();
 const length=[...text].length;
 if(length<min||length>max)return{error:{field,message:`${field} must be between ${min} and ${max} characters.`}};
 return{value:text};
}

function readNumber(value:unknown,field:string,max:number):{value?:number;error?:FieldError}{
 if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>max){
  return{error:{field,message:`${field} must be a whole number between 0 and ${max.toLocaleString('en-US')}.`}};
 }
 return{value};
}

/**
 * Validates badge fields. `requireAll` is true for create and PUT (every field
 * must be sent); PATCH merges the fields that are present into `existing`.
 */
function readBadgeFields(source:Record<string,unknown>,existing:Badge|undefined,requireAll:boolean):{values?:BadgeFields;error?:FieldError}{
 const keys=['name','description','emoji','metric','threshold','minGames'] as const;
 if(!requireAll&&!keys.some(k=>k in source)){
  return{error:{field:'form',message:'Send at least one field to update.'}};
 }
 const value=(key:typeof keys[number])=>(key in source?source[key]:(existing as unknown as Record<string,unknown>|undefined)?.[key]);
 // minGames is optional and defaults to 0; every other field is required on create/PUT.
 const required=keys.filter(key=>key!=='minGames');
 if(requireAll&&required.some(key=>!(key in source))){
  return{error:{field:'form',message:'Send name, description, emoji, metric and threshold.'}};
 }

 const name=readText(value('name'),'name',1,60);
 if(name.error)return{error:name.error};
 const description=readText(value('description'),'description',1,160);
 if(description.error)return{error:description.error};
 const emoji=readText(value('emoji'),'emoji',1,16);
 if(emoji.error)return{error:emoji.error};

 const metric=value('metric');
 if(typeof metric!=='string'||!METRIC_SET.has(metric)){
  return{error:{field:'metric',message:`Metric must be one of ${BADGE_METRICS.join(', ')}.`}};
 }
 const threshold=readNumber(value('threshold'),'threshold',metric==='accuracy'?100:MAX_NUMBER);
 if(threshold.error)return{error:threshold.error};

 const rawMinGames=value('minGames');
 const minGames=rawMinGames===undefined?{value:0}:readNumber(rawMinGames,'minGames',MAX_NUMBER);
 if(minGames.error)return{error:minGames.error};

 return{values:{name:name.value!,description:description.value!,emoji:emoji.value!,metric:metric as BadgeMetric,threshold:threshold.value!,minGames:minGames.value!}};
}

function publicBadge(badge:Badge,unlocked=false,unlockedAt:Date|null=null){
 return{
  id:badge.id,name:badge.name,description:badge.description,emoji:badge.emoji,
  metric:badge.metric,threshold:badge.threshold,minGames:badge.minGames,
  createdAt:badge.createdAt.toISOString(),updatedAt:badge.updatedAt.toISOString(),
  unlocked,unlockedAt:unlockedAt?unlockedAt.toISOString():null,
 };
}

async function parseBody(request:Request):Promise<{body?:Record<string,unknown>;error?:Response}>{
 let payload:unknown;
 try{payload=await request.json()}
 catch{return{error:jsonError(400,'form','Send a JSON body with the badge fields.')}}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)){
  return{error:jsonError(400,'form','Send a JSON body with the badge fields.')}
 }
 return{body:payload as Record<string,unknown>};
}

/**
 * Badges controller.
 * Users: GET /api/badges and GET /api/badges/:id only.
 * Admins (ADMIN_API_KEY): POST /api/badges, PATCH|PUT|DELETE /api/badges/:id.
 */
export const badgesController={
 /** GET /api/badges — every badge, with the signed-in player's unlocked state. */
 async list(request:Request){
  const who=await viewer(request);
  if(!who)return jsonError(401,'form','Log in with Google to continue.');
  try{
   const all=await badgesModel.listBadges();
   const unlocked=who.userId?await badgesModel.listUnlockedBadges(who.userId):[];
   const map=new Map(unlocked.map(u=>[u.badgeId,u.unlockedAt]));
   return jsonData({badges:all.map(b=>publicBadge(b,map.has(b.id),map.get(b.id)??null))});
  }catch(err){
   console.error('[badges] could not load badges:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not load badges. Try again.');
  }
 },

 /** GET /api/badges/:id — one badge with the player's unlocked state. */
 async get(request:Request,id:string){
  const who=await viewer(request);
  if(!who)return jsonError(401,'form','Log in with Google to continue.');
  try{
   const badge=await badgesModel.findBadgeById(id);
   if(!badge)return jsonError(404,'form','That badge does not exist.');
   const unlocked=who.userId?(await badgesModel.listUnlockedBadges(who.userId)).find(u=>u.badgeId===id):undefined;
   return jsonData({badge:publicBadge(badge,!!unlocked,unlocked?.unlockedAt??null)});
  }catch(err){
   console.error('[badges] could not load badge:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not load the badge. Try again.');
  }
 },

 /** POST /api/badges — admin creates a badge. */
 async create(request:Request){
  if(!isAdmin(request))return adminDenied();
  const parsed=await parseBody(request);
  if(parsed.error)return parsed.error;
  const source=parsed.body!;
  const id=typeof source.id==='string'?source.id.trim().toLowerCase():'';
  if(!ID_RE.test(id))return jsonError(400,'id','Id must be 2 to 32 lowercase letters, numbers or underscores.');
  const fields=readBadgeFields(source,undefined,true);
  if(fields.error)return jsonError(400,fields.error.field,fields.error.message);
  try{
   const badge=await badgesModel.createBadge({id,...fields.values!});
   return jsonData({badge:publicBadge(badge)},201);
  }catch(err){
   if(pgError(err).code==='23505')return jsonError(409,'id','That badge id is already taken.');
   console.error('[badges] could not create badge:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not create the badge. Try again.');
  }
 },

 /** PATCH|PUT /api/badges/:id — admin updates a badge. */
 async update(request:Request,id:string,replace:boolean){
  if(!isAdmin(request))return adminDenied();
  const parsed=await parseBody(request);
  if(parsed.error)return parsed.error;
  const source=parsed.body!;
  if('id' in source&&String(source.id).trim().toLowerCase()!==id){
   return jsonError(400,'id','Badge id cannot be changed.');
  }
  try{
   const existing=await badgesModel.findBadgeById(id);
   if(!existing)return jsonError(404,'form','That badge does not exist.');
   const fields=readBadgeFields(source,existing,replace);
   if(fields.error)return jsonError(400,fields.error.field,fields.error.message);
   const badge=await badgesModel.updateBadge(id,fields.values!);
   if(!badge)return jsonError(404,'form','That badge does not exist.');
   return jsonData({badge:publicBadge(badge)});
  }catch(err){
   console.error('[badges] could not update badge:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not update the badge. Try again.');
  }
 },

 /** DELETE /api/badges/:id — admin deletes a badge (its unlocks are removed too). */
 async remove(request:Request,id:string){
  if(!isAdmin(request))return adminDenied();
  try{
   const deleted=await badgesModel.deleteBadge(id);
   if(!deleted)return jsonError(404,'form','That badge does not exist.');
   return jsonData({ok:true});
  }catch(err){
   console.error('[badges] could not delete badge:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not delete the badge. Try again.');
  }
 },
};
