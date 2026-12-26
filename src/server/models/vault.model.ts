import {and,desc,eq,sql} from 'drizzle-orm';
import {type CandleRules} from '../../utils/candles';
import {periodStart,type StatsPeriod} from '../utils/period';
import {db} from '../db';
import type {DbClient} from '../db';
import {badges,questions,userAchievements,userStats,users} from '../db/schema';
import type {Badge} from '../db/schema';
import * as achievementsModel from './achievements.model';
import {loadCandleRules} from './candleSettings.model';
import * as candlesModel from './candles.model';
import * as statsModel from './stats.model';

/**
 * Models (M in MVC): database access for the owner-only control room
 * (analytics, player management, candle rows, leaderboard removal, badge stats).
 * Request validation and response shaping live in the controllers.
 */

export interface VaultCandleAggregate{
 totalUsers:number;tracked:number;availableTracked:number;empty:number;fullTracked:number;charging:number;dueNow:number;
}

export interface VaultOverviewData{
 users:{total:number;profiled:number;today:number;thisWeek:number;last7Days:number;googleLinked:number};
 games:{
  total:number;totalScore:number;totalAnswers:number;correctAnswers:number;highestScore:number;
  accuracy:number;averageScore:number;
  gamesToday:number;gamesThisWeek:number;activeToday:number;activeThisWeek:number;scoreToday:number;scoreThisWeek:number;
 };
 questions:{total:number;withImages:number;byDifficulty:{key:string;count:number}[];byCategory:{key:string;count:number}[]};
 candles:{tracked:number;available:number;full:number;charging:number;empty:number;dueNow:number;max:number;refillSeconds:number};
 badges:{total:number;unlocks:number};
 signups:{day:string;count:number}[];
 topPlayers:{userId:string;username:string|null;avatar:string|null;score:number;highestScore:number;gamesPlayed:number;correctAnswers:number;questionsAnswered:number}[];
 recentSignups:{id:string;username:string|null;email:string;avatar:string|null;createdAt:string}[];
}

/** Effective candle totals across all players, mirroring services/candles.service.applyRefill. */
export async function getCandleAggregate(global:CandleRules,client:DbClient=db):Promise<VaultCandleAggregate>{
 const result=await client.execute<{
  total_users:number;tracked:number;available_tracked:number;empty:number;full_tracked:number;charging:number;due_now:number;
 }>(sql`
  with rules as (
   select candles, refill_at,
    coalesce(max_candles, ${global.maxCandles}) as max_candles,
    coalesce(refill_seconds, ${global.refillSeconds}) as refill_seconds
   from user_candles
  ),
  eff as (
   select candles, refill_at, max_candles,
    case
     when candles >= max_candles then max_candles
     when refill_at is null then candles
     when refill_at <= now() then least(max_candles, candles + floor(extract(epoch from (now() - refill_at)) / refill_seconds)::int + 1)
     else candles
    end as eff_candles,
    case
     when candles >= max_candles then null
     when refill_at is null then null
     when refill_at <= now() and candles + floor(extract(epoch from (now() - refill_at)) / refill_seconds)::int + 1 >= max_candles then null
     when refill_at <= now() then refill_at + make_interval(secs => (floor(extract(epoch from (now() - refill_at)) / refill_seconds)::int + 1) * refill_seconds)
     else refill_at
    end as eff_refill,
    (refill_at is not null and refill_at <= now() and candles < max_candles) as persisted_due
   from rules
  )
  select
   (select count(*)::int from users) as total_users,
   count(*)::int as tracked,
   coalesce(sum(eff_candles),0)::int as available_tracked,
   count(*) filter (where eff_candles = 0)::int as empty,
   count(*) filter (where eff_candles = max_candles)::int as full_tracked,
   count(*) filter (where eff_refill is not null or (candles < max_candles and refill_at is null))::int as charging,
   count(*) filter (where persisted_due)::int as due_now
  from eff
 `);
 const row=result.rows[0];
 return{
  totalUsers:row?.total_users??0,
  tracked:row?.tracked??0,
  availableTracked:row?.available_tracked??0,
  empty:row?.empty??0,
  fullTracked:row?.full_tracked??0,
  charging:row?.charging??0,
  dueNow:row?.due_now??0,
 };
}

export async function getOverview(now=new Date()):Promise<VaultOverviewData>{
 const dayStart=periodStart('daily',now)!;
 const weekStart=periodStart('weekly',now)!;
 const weekAgo=new Date(now.getTime()-7*24*60*60*1000);
 const rules=await loadCandleRules();

 const [userRes,allRes,dailyRes,weeklyRes,qRes,diffRes,catRes,candleAgg,badgeRes,signupRes,topRes,recentRes]=await Promise.all([
  db.execute<{total:number;profiled:number;today:number;this_week:number;last7:number;google_linked:number}>(sql`
   select count(*)::int as total,
    count(*) filter (where username is not null)::int as profiled,
    count(*) filter (where created_at >= ${dayStart})::int as today,
    count(*) filter (where created_at >= ${weekStart})::int as this_week,
    count(*) filter (where created_at >= ${weekAgo})::int as last7,
    count(*) filter (where google_id is not null)::int as google_linked
   from users
  `),
  db.execute<{total_games:number;total_score:string;total_answers:number;correct_answers:number;highest_score:number}>(sql`
   select coalesce(sum(games_played),0)::int as total_games,
    coalesce(sum(score),0)::bigint as total_score,
    coalesce(sum(questions_answered),0)::int as total_answers,
    coalesce(sum(correct_answers),0)::int as correct_answers,
    coalesce(max(highest_score),0)::int as highest_score
   from user_stats where period = 'all_time'
  `),
  db.execute<{games:number;score:string;active:number}>(sql`
   select coalesce(sum(games_played),0)::int as games,
    coalesce(sum(score),0)::bigint as score,
    count(*) filter (where games_played > 0)::int as active
   from user_stats where period = 'daily' and updated_at >= ${dayStart}
  `),
  db.execute<{games:number;score:string;active:number}>(sql`
   select coalesce(sum(games_played),0)::int as games,
    coalesce(sum(score),0)::bigint as score,
    count(*) filter (where games_played > 0)::int as active
   from user_stats where period = 'weekly' and updated_at >= ${weekStart}
  `),
  db.execute<{total:number;with_images:number}>(sql`
   select count(*)::int as total, count(*) filter (where image is not null)::int as with_images from questions
  `),
  db.execute<{key:string;count:number}>(sql`
   select coalesce(difficulty::text,'unset') as key, count(*)::int as count
   from questions group by 1 order by 2 desc, 1
  `),
  db.execute<{key:string;count:number}>(sql`
   select coalesce(nullif(btrim(category),''),'Uncategorised') as key, count(*)::int as count
   from questions group by 1 order by 2 desc, 1
  `),
  getCandleAggregate(rules),
  db.execute<{total:number;unlocks:number}>(sql`
   select (select count(*)::int from badges) as total,
    (select count(*)::int from user_achievements) as unlocks
  `),
  db.execute<{day:string;count:number}>(sql`
   select to_char(d, 'YYYY-MM-DD') as day, count(u.id)::int as count
   from generate_series((current_date - 6)::timestamp, current_date::timestamp, interval '1 day') as d
   left join users u on u.created_at >= d and u.created_at < d + interval '1 day'
   group by d order by d
  `),
  db.execute<{user_id:string;username:string|null;avatar:string|null;score:number;highest_score:number;games_played:number;correct_answers:number;questions_answered:number}>(sql`
   select id as user_id, username, avatar, score, highest_score, games_played, correct_answers, questions_answered
   from leaderboard
   where period = 'all_time' and username is not null and games_played > 0
   order by score desc, highest_score desc, updated_at asc
   limit 5
  `),
  db.execute<{id:string;username:string|null;email:string;avatar:string|null;created_at:Date}>(sql`
   select id, username, email, avatar, created_at from users order by created_at desc limit 5
  `),
 ]);

 const u=userRes.rows[0];
 const all=allRes.rows[0];
 const d=dailyRes.rows[0];
 const w=weeklyRes.rows[0];
 const q=qRes.rows[0];
 const b=badgeRes.rows[0];
 const totalGames=all?.total_games??0;
 const totalScore=Number(all?.total_score??0);
 const totalAnswers=all?.total_answers??0;
 const correctAnswers=all?.correct_answers??0;
 const untracked=Math.max(0,candleAgg.totalUsers-candleAgg.tracked);

 return{
  users:{
   total:u?.total??0,
   profiled:u?.profiled??0,
   today:u?.today??0,
   thisWeek:u?.this_week??0,
   last7Days:u?.last7??0,
   googleLinked:u?.google_linked??0,
  },
  games:{
   total:totalGames,
   totalScore,
   totalAnswers,
   correctAnswers,
   highestScore:all?.highest_score??0,
   accuracy:totalAnswers>0?Math.round(correctAnswers/totalAnswers*100):0,
   averageScore:totalGames>0?Math.round(totalScore/totalGames):0,
   gamesToday:d?.games??0,
   gamesThisWeek:w?.games??0,
   activeToday:d?.active??0,
   activeThisWeek:w?.active??0,
   scoreToday:Number(d?.score??0),
   scoreThisWeek:Number(w?.score??0),
  },
  questions:{
   total:q?.total??0,
   withImages:q?.with_images??0,
   byDifficulty:diffRes.rows,
   byCategory:catRes.rows,
  },
  candles:{
   tracked:candleAgg.tracked,
   available:untracked*rules.maxCandles+candleAgg.availableTracked,
   full:untracked+candleAgg.fullTracked,
   charging:candleAgg.charging,
   empty:candleAgg.empty,
   dueNow:candleAgg.dueNow,
   max:rules.maxCandles,
   refillSeconds:rules.refillSeconds,
  },
  badges:{total:b?.total??0,unlocks:b?.unlocks??0},
  signups:signupRes.rows,
  topPlayers:topRes.rows.map(row=>({
   userId:row.user_id,username:row.username,avatar:row.avatar,score:row.score,
   highestScore:row.highest_score,gamesPlayed:row.games_played,
   correctAnswers:row.correct_answers,questionsAnswered:row.questions_answered,
  })),
  recentSignups:recentRes.rows.map(row=>({
   id:row.id,username:row.username,email:row.email,avatar:row.avatar,
   createdAt:new Date(row.created_at).toISOString(),
  })),
 };
}

/** ---- Players ---- */

export interface VaultUserListQuery{query:string;page:number;limit:number}

export interface VaultUserRow{
 id:string;username:string|null;email:string;avatar:string|null;createdAt:Date;
 gamesPlayed:number;score:number;highestScore:number;correctAnswers:number;questionsAnswered:number;
 bestStreak:number;perfectSevens:number;achievementsCount:number;solvedCount:number;
 candleRow:{candles:number;refillAt:Date|null;maxCandles:number|null;refillSeconds:number|null}|null;
 lastPlayedAt:Date|null;
}

function searchFilter(query:string,alias='u'){
 const q=query.trim().toLowerCase();
 if(!q)return sql``;
 return sql`where (strpos(lower(coalesce(${sql.raw(`${alias}.username`)},'')), ${q}) > 0
  or strpos(lower(${sql.raw(`${alias}.email`)}), ${q}) > 0
  or ${sql.raw(`${alias}.id`)}::text = ${q})`;
}

export async function listUsers(query:VaultUserListQuery,client:DbClient=db):Promise<{rows:VaultUserRow[];total:number}>{
 const where=searchFilter(query.query);
 const offset=(query.page-1)*query.limit;
 const [countRes,rowsRes]=await Promise.all([
  client.execute<{total:number}>(sql`select count(*)::int as total from users u ${where}`),
  client.execute<{
   id:string;username:string|null;email:string;avatar:string|null;created_at:Date;
   games_played:number;score:string;highest_score:number;correct_answers:number;questions_answered:number;
   best_streak:number;perfect_sevens:number;achievements_count:number;solved_count:number;
   candle_candles:number|null;candle_refill_at:Date|null;candle_max_candles:number|null;candle_refill_seconds:number|null;last_played_at:Date|null;
  }>(sql`
   select u.id, u.username, u.email, u.avatar, u.created_at,
    coalesce(s.games_played,0)::int as games_played,
    coalesce(s.score,0)::bigint as score,
    coalesce(s.highest_score,0)::int as highest_score,
    coalesce(s.correct_answers,0)::int as correct_answers,
    coalesce(s.questions_answered,0)::int as questions_answered,
    coalesce(s.best_streak,0)::int as best_streak,
    coalesce(s.perfect_sevens,0)::int as perfect_sevens,
    (select count(*)::int from user_achievements ua where ua.user_id = u.id) as achievements_count,
    (select count(*)::int from user_question_progress p where p.user_id = u.id and p.correct_count > 0) as solved_count,
    c.candles as candle_candles, c.refill_at as candle_refill_at,
    c.max_candles as candle_max_candles, c.refill_seconds as candle_refill_seconds,
    s.updated_at as last_played_at
   from users u
   left join user_stats s on s.user_id = u.id and s.period = 'all_time'
   left join user_candles c on c.user_id = u.id
   ${where}
   order by u.created_at desc, u.id desc
   limit ${query.limit} offset ${offset}
  `),
 ]);
 return{
  total:countRes.rows[0]?.total??0,
  rows:rowsRes.rows.map(row=>({
   id:row.id,username:row.username,email:row.email,avatar:row.avatar,
   createdAt:new Date(row.created_at),
   gamesPlayed:row.games_played,score:Number(row.score),highestScore:row.highest_score,
   correctAnswers:row.correct_answers,questionsAnswered:row.questions_answered,
   bestStreak:row.best_streak,perfectSevens:row.perfect_sevens,
   achievementsCount:row.achievements_count,solvedCount:row.solved_count,
   candleRow:row.candle_candles===null?null:{candles:row.candle_candles,refillAt:row.candle_refill_at?new Date(row.candle_refill_at):null,maxCandles:row.candle_max_candles,refillSeconds:row.candle_refill_seconds},
   lastPlayedAt:row.last_played_at?new Date(row.last_played_at):null,
  })),
 };
}

export async function getUserDetail(userId:string,client:DbClient=db){
 const [userRow]=await client.select({
  id:users.id,username:users.username,email:users.email,avatar:users.avatar,
  googleLinked:sql<boolean>`${users.googleId} is not null`,
  createdAt:users.createdAt,updatedAt:users.updatedAt,
 }).from(users).where(eq(users.id,userId)).limit(1);
 if(!userRow)return null;

 const [statsRows,candleRow,progressRes,questionStats,achievements,totalQuestionsRes]=await Promise.all([
  statsModel.listUserStats(userId,client),
  candlesModel.findCandles(userId,client),
  client.execute<{attempted:number;solved:number}>(sql`
   select count(*)::int as attempted,
    count(*) filter (where correct_count > 0)::int as solved
   from user_question_progress where user_id = ${userId}
  `),
  statsModel.getQuestionStats(userId,client),
  achievementsModel.listUserAchievements(userId,client),
  client.execute<{total:number}>(sql`select count(*)::int as total from questions`),
 ]);
 const progress=progressRes.rows[0];
 return{
  user:userRow,
  statsRows,
  candleRow:candleRow??null,
  progress:{attempted:progress?.attempted??0,solved:progress?.solved??0,totalQuestions:totalQuestionsRes.rows[0]?.total??0},
  questionStats:questionStats??null,
  achievements,
 };
}

export type VaultUserDetail=NonNullable<Awaited<ReturnType<typeof getUserDetail>>>;

export async function deleteUser(userId:string,client:DbClient=db):Promise<boolean>{
 const rows=await client.delete(users).where(eq(users.id,userId)).returning({id:users.id});
 return rows.length>0;
}

/** ---- Candles ---- */

export interface VaultCandleListQuery{query:string;page:number;limit:number}

export interface VaultCandleRow{
 userId:string;username:string|null;email:string;avatar:string|null;
 hasRow:boolean;
 candles:number;refillAt:Date|null;updatedAt:Date|null;
 maxCandles:number|null;refillSeconds:number|null;
}

export async function listCandleRows(query:VaultCandleListQuery,client:DbClient=db):Promise<{rows:VaultCandleRow[];total:number}>{
 const q=query.query.trim().toLowerCase();
 const where=q
  ?sql`where (strpos(lower(coalesce(u.username,'')), ${q}) > 0 or strpos(lower(u.email), ${q}) > 0 or u.id::text = ${q})`
  :sql``;
 const offset=(query.page-1)*query.limit;
 const [countRes,rowsRes]=await Promise.all([
  client.execute<{total:number}>(sql`select count(*)::int as total from users u ${where}`),
  client.execute<{user_id:string;username:string|null;email:string;avatar:string|null;candles:number|null;refill_at:Date|null;updated_at:Date|null;max_candles:number|null;refill_seconds:number|null}>(sql`
   select u.id as user_id, u.username, u.email, u.avatar,
    c.candles, c.refill_at, c.updated_at, c.max_candles, c.refill_seconds
   from users u
   left join user_candles c on c.user_id = u.id
   ${where}
   order by (c.user_id is null) asc, c.refill_at asc nulls last, u.created_at desc
   limit ${query.limit} offset ${offset}
  `),
 ]);
 return{
  total:countRes.rows[0]?.total??0,
  rows:rowsRes.rows.map(row=>({
   userId:row.user_id,username:row.username,email:row.email,avatar:row.avatar,
   hasRow:row.candles!==null,
   candles:row.candles??0,
   refillAt:row.refill_at?new Date(row.refill_at):null,
   updatedAt:row.updated_at?new Date(row.updated_at):null,
   maxCandles:row.max_candles,refillSeconds:row.refill_seconds,
  })),
 };
}

/** ---- Leaderboard admin ---- */

export async function removeFromLeaderboard(period:StatsPeriod,userId:string,client:DbClient=db):Promise<boolean>{
 const rows=await client.update(userStats).set({
  score:0,highestScore:0,gamesPlayed:0,correctAnswers:0,questionsAnswered:0,
  bestStreak:0,perfectSevens:0,updatedAt:new Date(),
 }).where(and(eq(userStats.userId,userId),eq(userStats.period,period))).returning({userId:userStats.userId});
 return rows.length>0;
}

/** ---- Badges & achievements ---- */

export interface VaultBadgeRow extends Badge{unlockCount:number}

export async function listBadgesWithCounts(client:DbClient=db):Promise<VaultBadgeRow[]>{
 return client.select({
  id:badges.id,name:badges.name,description:badges.description,emoji:badges.emoji,
  metric:badges.metric,threshold:badges.threshold,minGames:badges.minGames,
  createdAt:badges.createdAt,updatedAt:badges.updatedAt,
  unlockCount:sql<number>`(select count(*)::int from ${userAchievements} where ${userAchievements.badgeId} = ${badges.id})`,
 }).from(badges).orderBy(badges.id);
}

export async function listRecentUnlocks(limit=15,client:DbClient=db){
 return client.select({
  userId:userAchievements.userId,
  badgeId:userAchievements.badgeId,
  unlockedAt:userAchievements.unlockedAt,
  username:users.username,
  email:users.email,
  avatar:users.avatar,
  badgeName:badges.name,
  emoji:badges.emoji,
 }).from(userAchievements)
  .innerJoin(users,eq(userAchievements.userId,users.id))
  .innerJoin(badges,eq(userAchievements.badgeId,badges.id))
  .orderBy(desc(userAchievements.unlockedAt))
  .limit(limit);
}


