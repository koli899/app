import type {LeaderboardRow} from '../db/schema';
import type {BoardQuery} from '../models/leaderboard.model';
import {getLeaderboardMe,getLeaderboardTop,getUser} from '../services/cache.service';
import {parsePeriod,periodEnd,periodStart} from '../utils/period';
import {getSessionUserId} from '../utils/session';

/** How many players each board shows. */
export const LEADERBOARD_LIMIT=50;

function jsonError(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

function jsonData(data:unknown,status=200){
 return Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
}

function logError(scope:string,err:unknown){
 console.error(`[leaderboard] ${scope}:`,err instanceof Error?err.message:err);
}

function publicEntry(row:LeaderboardRow,rank:number,userId:string){
 const accuracy=row.questionsAnswered>0?Math.round(row.correctAnswers/row.questionsAnswered*100):0;
 return{
  rank,userId:row.userId,username:row.username??'Player',avatar:row.avatar,
  score:row.score,highestScore:row.highestScore,gamesPlayed:row.gamesPlayed,
  bestStreak:row.bestStreak,accuracy,isMe:row.userId===userId,
 };
}

/**
 * Leaderboard controller (read-only).
 * GET /api/leaderboard?period=daily|weekly|all_time -> the period's top 50 plus the
 * signed-in player's own standing. Rankings come from the `leaderboard` view, which
 * is backed by user_stats, so they always match the stats the player sees.
 */
export const leaderboardController={
 async list(request:Request){
  const userId=getSessionUserId(request);
  if(!userId)return jsonError(401,'form','Log in with Google to continue.');

  const requested=new URL(request.url).searchParams.get('period');
  const parsed=parsePeriod(requested);
  if(requested&&!parsed)return jsonError(400,'period','Choose daily, weekly or all_time.');
  const period=parsed??'daily';

  try{
   const user=await getUser(userId);
   if(!user)return jsonError(401,'form','Log in with Google to continue.');

   const now=new Date();
   const query:BoardQuery={period,since:periodStart(period,now)};
   const rows=await getLeaderboardTop(period,query,LEADERBOARD_LIMIT);
   const meEntry=await getLeaderboardMe(period,userId,query);
   const me=meEntry?publicEntry(meEntry.row,meEntry.rank,userId):null;

   return jsonData({
    period,
    limit:LEADERBOARD_LIMIT,
    resetsAt:periodEnd(period,now)?.toISOString()??null,
    top:rows.map((row,i)=>publicEntry(row,i+1,userId)),
    me,
   });
  }catch(err){
   logError('could not load board',err);
   return jsonError(500,'form','Could not load the leaderboard. Try again.');
  }
 },
};
