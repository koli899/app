import {and,asc,desc,eq,gte,gt,isNotNull,lt,or,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient} from '../db';
import {leaderboard} from '../db/schema';
import type {StatsPeriod} from '../utils/period';

/** Models (M in MVC): database access for the read-only `leaderboard` view. */

export interface BoardQuery{
 period:StatsPeriod;
 /** Only rows updated on/after this instant count (drops stale daily/weekly rows). Null = all_time. */
 since:Date|null;
}

/**
 * A row is on the board only when the player finished setup (username set) and
 * has played at least one game in this period. Daily/weekly rows also have to be
 * fresh — `since` is the start of the current period.
 */
function onBoard(query:BoardQuery){
 const parts=[eq(leaderboard.period,query.period),isNotNull(leaderboard.username),gt(leaderboard.gamesPlayed,0)];
 if(query.since)parts.push(gte(leaderboard.updatedAt,query.since));
 return and(...parts);
}

export async function listTop(query:BoardQuery,limit:number,client:DbClient=db){
 return client.select().from(leaderboard)
  .where(onBoard(query))
  .orderBy(desc(leaderboard.score),desc(leaderboard.highestScore),asc(leaderboard.updatedAt))
  .limit(limit);
}

export async function findEntry(userId:string,query:BoardQuery,client:DbClient=db){
 const [row]=await client.select().from(leaderboard)
  .where(and(eq(leaderboard.userId,userId),onBoard(query)))
  .limit(1);
 return row;
}

/** How many entries rank above `entry` using the same order as listTop (ties share a rank). */
export async function countRankedAbove(
 entry:{score:number;highestScore:number;updatedAt:Date},
 query:BoardQuery,
 client:DbClient=db,
):Promise<number>{
 const higher=or(
  gt(leaderboard.score,entry.score),
  and(eq(leaderboard.score,entry.score),gt(leaderboard.highestScore,entry.highestScore)),
  and(eq(leaderboard.score,entry.score),eq(leaderboard.highestScore,entry.highestScore),lt(leaderboard.updatedAt,entry.updatedAt)),
 );
 const [row]=await client.select({count:sql<number>`count(*)::int`})
  .from(leaderboard)
  .where(and(onBoard(query),higher));
 return row?.count??0;
}
