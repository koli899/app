import type {Badge,LeaderboardRow,Question,User} from '../db/schema';
import * as badgesModel from '../models/badges.model';
import * as leaderboardModel from '../models/leaderboard.model';
import type {BoardQuery} from '../models/leaderboard.model';
import * as questionsModel from '../models/questions.model';
import * as usersModel from '../models/users.model';
import {del,delKeys,getJson,setJson} from '../utils/cache';
import {PERIODS,type StatsPeriod} from '../utils/period';

/**
 * Cache-aside helpers for the hot read paths (sessions, question bank, badge
 * catalog, leaderboard). Controllers call these instead of the models so the
 * DB is only hit on a miss; mutations call the matching invalidate function.
 */

const USER_TTL=60;
const MISSING_USER_TTL=10;
const BADGES_TTL=300;
const QUESTIONS_TTL=300;
const BOARD_TTL=5;
const BOARD_ME_TTL=5;

const keys={
 user:(id:string)=>`gkb:v1:user:${id}`,
 badges:'gkb:v1:badges',
 questions:'gkb:v1:questions',
 questionIds:'gkb:v1:question-ids',
 boardTop:(period:StatsPeriod)=>`gkb:v1:leaderboard:top:${period}`,
 boardMe:(period:StatsPeriod,userId:string)=>`gkb:v1:leaderboard:me:${period}:${userId}`,
};

type SerializedUser=Omit<User,'createdAt'|'updatedAt'>&{createdAt:string;updatedAt:string};
const serializeUser=(user:User):SerializedUser=>({...user,createdAt:user.createdAt.toISOString(),updatedAt:user.updatedAt.toISOString()});
const reviveUser=(user:SerializedUser):User=>({...user,createdAt:new Date(user.createdAt),updatedAt:new Date(user.updatedAt)});

type SerializedBadge=Omit<Badge,'createdAt'|'updatedAt'>&{createdAt:string;updatedAt:string};
const serializeBadge=(badge:Badge):SerializedBadge=>({...badge,createdAt:badge.createdAt.toISOString(),updatedAt:badge.updatedAt.toISOString()});
const reviveBadge=(badge:SerializedBadge):Badge=>({...badge,createdAt:new Date(badge.createdAt),updatedAt:new Date(badge.updatedAt)});

type SerializedBoardRow=Omit<LeaderboardRow,'updatedAt'>&{updatedAt:string};
const serializeBoardRow=(row:LeaderboardRow):SerializedBoardRow=>({...row,updatedAt:row.updatedAt.toISOString()});
const reviveBoardRow=(row:SerializedBoardRow):LeaderboardRow=>({...row,updatedAt:new Date(row.updatedAt)});

export interface MeBoardEntry{row:LeaderboardRow;rank:number}
type SerializedMe={row:SerializedBoardRow;rank:number};

/** Cached session/profile lookup; missing users are cached briefly too. */
export async function getUser(id:string):Promise<User|undefined>{
 const cached=await getJson<SerializedUser|null>(keys.user(id));
 if(cached!==undefined)return cached?reviveUser(cached):undefined;
 const user=await usersModel.findUserById(id);
 await setJson(keys.user(id),user?serializeUser(user):null,user?USER_TTL:MISSING_USER_TTL);
 return user;
}

export async function invalidateUser(id:string):Promise<void>{
 await del(keys.user(id));
}

/** Cached badge definitions (admin-managed; invalidated on every write). */
export async function getBadges():Promise<Badge[]>{
 const cached=await getJson<SerializedBadge[]>(keys.badges);
 if(cached)return cached.map(reviveBadge);
 const rows=await badgesModel.listBadges();
 await setJson(keys.badges,rows.map(serializeBadge),BADGES_TTL);
 return rows;
}

export async function invalidateBadges():Promise<void>{
 await del(keys.badges);
}

/** The whole question bank. Small enough to keep in cache; avoids per-round DB sorting. */
export async function getQuestionBank():Promise<Question[]>{
 const cached=await getJson<Question[]>(keys.questions);
 if(cached)return cached;
 const rows=await questionsModel.listQuestions();
 await setJson(keys.questions,rows,QUESTIONS_TTL);
 return rows;
}

/** Just the question ids, used to skip the per-answer existence query. */
export async function getQuestionIds():Promise<Set<number>>{
 const cached=await getJson<number[]>(keys.questionIds);
 if(cached)return new Set(cached);
 const bank=await getQuestionBank();
 const ids=bank.map(question=>question.id);
 await setJson(keys.questionIds,ids,QUESTIONS_TTL);
 return new Set(ids);
}

export async function invalidateQuestions():Promise<void>{
 await delKeys([keys.questions,keys.questionIds]);
}

/** Top-N rows for a board period, shared across players (isMe is applied per request). */
export async function getLeaderboardTop(period:StatsPeriod,query:BoardQuery,limit:number):Promise<LeaderboardRow[]>{
 const cached=await getJson<SerializedBoardRow[]>(keys.boardTop(period));
 if(cached)return cached.map(reviveBoardRow);
 const rows=await leaderboardModel.listTop(query,limit);
 await setJson(keys.boardTop(period),rows.map(serializeBoardRow),BOARD_TTL);
 return rows;
}

/** One player's own standing on a board, cached briefly per user. */
export async function getLeaderboardMe(period:StatsPeriod,userId:string,query:BoardQuery):Promise<MeBoardEntry|null>{
 const key=keys.boardMe(period,userId);
 const cached=await getJson<SerializedMe|null>(key);
 if(cached!==undefined)return cached?{row:reviveBoardRow(cached.row),rank:cached.rank}:null;
 const row=await leaderboardModel.findEntry(userId,query);
 if(!row){
  await setJson(key,null,BOARD_ME_TTL);
  return null;
 }
 const rank=await leaderboardModel.countRankedAbove(row,query)+1;
 await setJson(key,{row:serializeBoardRow(row),rank},BOARD_ME_TTL);
 return{row,rank};
}

/** Called after a match finishes: the board changed for every period. */
export async function invalidateLeaderboard(userId?:string):Promise<void>{
 const list=PERIODS.map(period=>keys.boardTop(period));
 if(userId)for(const period of PERIODS)list.push(keys.boardMe(period,userId));
 await delKeys(list);
}
