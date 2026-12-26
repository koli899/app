import {VAULT_API} from '../utils/vault';
import type {CandleState} from '../utils/candles';
import type {BroadcastInput,BroadcastSummary,DailyEmailSettings} from '../utils/mail';

/** API client for the owner-only control room. Every call sends the OTP session cookie. */

export class VaultError extends Error{
 constructor(public field:string,message:string,public status:number){super(message)}
}

async function request<T>(path:string,init?:RequestInit):Promise<T>{
 let res:Response;
 try{
  res=await fetch(`${VAULT_API}${path}`,{
   credentials:'same-origin',
   ...init,
   headers:{...(init?.body?{'Content-Type':'application/json'}:{}),...(init?.headers??{})},
  });
 }catch{throw new VaultError('form','Something went wrong. Check your connection and try again.',0)}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {field?:unknown;message?:unknown};
  throw new VaultError(
   typeof body.field==='string'?body.field:'form',
   typeof body.message==='string'?body.message:'Something went wrong. Try again.',
   res.status,
  );
 }
 return data as T;
}

const body=(method:string,payload:unknown):RequestInit=>({method,body:JSON.stringify(payload)});
const query=(params:Record<string,string|number|undefined>)=>{
 const search=new URLSearchParams();
 for(const [key,value] of Object.entries(params)){
  if(value!==undefined&&value!=='')search.set(key,String(value));
 }
 const text=search.toString();
 return text?`?${text}`:'';
};

/* ---------------- Shapes ---------------- */

export interface VaultSessionInfo{authed:boolean;email:string|null;expiresAt:string|null}
export interface OtpRequestResult{ok:true;expiresInSeconds:number;resendInSeconds:number}

export interface VaultOverview{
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
 generatedAt:string;
}

export interface VaultUserItem{
 id:string;username:string|null;email:string;avatar:string|null;
 joinedAt:string;lastPlayedAt:string|null;
 gamesPlayed:number;score:number;highestScore:number;
 correctAnswers:number;questionsAnswered:number;bestStreak:number;perfectSevens:number;
 accuracy:number;averageScore:number;
 achievementsCount:number;solvedCount:number;candles:CandleState;
}

export interface PeriodStats{
 score:number;highestScore:number;gamesPlayed:number;correctAnswers:number;
 questionsAnswered:number;bestStreak:number;perfectSevens:number;
 accuracy:number;averageScore:number;updatedAt:string|null;
}

export interface VaultUserDetail{
 user:{id:string;username:string|null;email:string;avatar:string|null;googleLinked:boolean;joinedAt:string;updatedAt:string};
 stats:{daily:PeriodStats;weekly:PeriodStats;all_time:PeriodStats};
 currentMatch:{score:number;questionsAttempted:number[];correctAnswers:number[];startedAt:string|null};
 candles:CandleState;
 achievements:{badgeId:string;emoji:string;name:string;description:string;unlockedAt:string}[];
 progress:{attempted:number;solved:number;totalQuestions:number};
}

export interface VaultQuestionItem{
 id:number;question:string;correctAnswer:string;incorrectAnswers:string[];
 category:string|null;difficulty:'easy'|'medium'|'hard';
 explanation:string|null;hints:string|null;hasImage:boolean;imageAlt:string|null;
}
export interface VaultQuestionFull extends VaultQuestionItem{image:string|null}
export interface QuestionInput{
 question:string;correctAnswer:string;incorrectAnswers:string[];
 category:string|null;difficulty:'easy'|'medium'|'hard';
 explanation:string|null;hints:string|null;image:string|null;imageAlt:string|null;
}

export interface VaultCandleItem{
 userId:string;username:string|null;email:string;avatar:string|null;
 hasRow:boolean;
 candles:CandleState;maxCandles:number|null;refillSeconds:number|null;
 due:boolean;refillAt:string|null;updatedAt:string|null;
}
export interface VaultCandleSummary{
 tracked:number;available:number;full:number;charging:number;empty:number;dueNow:number;max:number;refillSeconds:number;
}
export interface VaultCandleSettings{
 maxCandles:number;refillSeconds:number;updatedAt:string;
}
export interface VaultCandleSettingsInput{
 maxCandles?:number;refillSeconds?:number;
}

export interface VaultLeaderboardItem{
 rank:number;userId:string;username:string;avatar:string;
 score:number;highestScore:number;gamesPlayed:number;correctAnswers:number;questionsAnswered:number;
 bestStreak:number;accuracy:number;updatedAt:string;
}

export interface VaultDeletedAccountItem{
 id:string;username:string|null;email:string;deletionCount:number;
 firstDeletedAt:string;lastDeletedAt:string;
}

export type VaultLogLevel='error'|'warn'|'info';

export interface VaultLogEntry{id:number;level:VaultLogLevel;scope:string;message:string;time:string}

export interface VaultCronStatus{
 name:string;label:string;intervalMs:number;enabled:boolean;running:boolean;
 runs:number;failures:number;lastRunAt:string|null;lastDurationMs:number|null;
 nextRunAt:string|null;lastResult:string|null;lastError:string|null;
}

export interface VaultLogSnapshot{
 startedAt:string;uptimeSeconds:number;
 counts:{error:number;warn:number;info:number;total:number};
 items:VaultLogEntry[];crons:VaultCronStatus[];
}

export interface VaultBadge{
 id:string;name:string;description:string;emoji:string;
 metric:string;threshold:number;minGames:number;unlockCount:number;
 createdAt:string;updatedAt:string;
}
export interface VaultBadgeInput{
 id?:string;name:string;description:string;emoji:string;metric:string;threshold:number;minGames:number;
}
export interface VaultRecentUnlock{
 userId:string;badgeId:string;unlockedAt:string;username:string|null;email:string;avatar:string|null;badgeName:string;emoji:string;
}

export interface VaultDailyQuestion{
 id:number;question:string;category:string|null;difficulty:'easy'|'medium'|'hard'|null;
}
export interface VaultDailySlot{
 date:string;theme:string;questionIds:number[];questions:VaultDailyQuestion[];
 attempts:number;completed:number;updatedAt:string|null;
}
export interface VaultDailyBoardItem{
 rank:number;userId:string;username:string;avatar:string;
 score:number;correctAnswers:number;totalQuestions:number;bestStreak:number;completedAt:string;
}

export interface Paged<T>{items:T[];total:number;page:number;limit:number;pages:number}

export type EmailCampaignInput=Omit<DailyEmailSettings,'lastSentOn'|'lastSentAt'|'lastSentCount'|'updatedAt'>;

export interface VaultEmailLogItem{
 id:string;userId:string;username:string|null;email:string;status:string;error:string|null;createdAt:string;
}

export interface VaultMailDesign{html:string;css:string;updatedAt:string|null}

export interface VaultEmailCampaign{
 settings:DailyEmailSettings;
 recipients:number;
 sentToday:number;
 failedToday:number;
 provider:'resend'|'smtp'|'none';
 latestSend:{sendDate:string;createdAt:string}|null;
 log:VaultEmailLogItem[];
 broadcasts:BroadcastSummary[];
 template:VaultMailDesign;
}

export interface VaultEmailSendResult{status:string;sent:number;failed:number;total:number}
export interface VaultBroadcastResult{id:string;sent:number;failed:number;total:number}
export type VaultBroadcastInput=BroadcastInput;

/* ---------------- API ---------------- */

export const vaultApi={
 /* Auth */
 session:()=>request<VaultSessionInfo>('/auth/session'),
 requestOtp:(email:string)=>request<OtpRequestResult>('/auth/request-otp',body('POST',{email})),
 verifyOtp:(email:string,code:string)=>request<{ok:true;email:string}>('/auth/verify-otp',body('POST',{email,code})),
 logout:()=>request<{ok:true}>('/auth/logout',body('POST',{})),

 /* Overview */
 overview:()=>request<VaultOverview>('/overview'),

 /* Players */
 users:(params:{q?:string;page?:number;limit?:number})=>request<Paged<VaultUserItem>>(`/users${query(params)}`),
 user:(id:string)=>request<VaultUserDetail>(`/users/${encodeURIComponent(id)}`),
 setUserCandles:(id:string,payload:{candles?:number;add?:number;minutes?:number;maxCandles?:number|null;refillSeconds?:number|null})=>
  request<{candles:CandleState}>(`/users/${encodeURIComponent(id)}/candles`,body('PATCH',payload)),
 deleteUser:(id:string)=>request<{ok:true}>(`/users/${encodeURIComponent(id)}`,{method:'DELETE'}),
 grantAchievement:(id:string,payload:{badgeId:string;unlockedAt?:string})=>
  request<{achievement:VaultUserDetail['achievements'][number]}>(`/users/${encodeURIComponent(id)}/achievements`,body('POST',payload)),
 revokeAchievement:(id:string,badgeId:string)=>
  request<{ok:true}>(`/users/${encodeURIComponent(id)}/achievements/${encodeURIComponent(badgeId)}`,{method:'DELETE'}),

 /* Questions */
 questions:(params:{q?:string;category?:string;difficulty?:string;page?:number;limit?:number})=>
  request<Paged<VaultQuestionItem>&{categories:string[]}>(`/questions${query(params)}`),
 question:(id:number)=>request<{question:VaultQuestionFull}>(`/questions/${id}`),
 createQuestion:(payload:QuestionInput)=>request<{question:VaultQuestionFull}>('/questions',body('POST',payload)),
 updateQuestion:(id:number,payload:Partial<QuestionInput>)=>request<{question:VaultQuestionFull}>(`/questions/${id}`,body('PATCH',payload)),
 deleteQuestion:(id:number)=>request<{ok:true}>(`/questions/${id}`,{method:'DELETE'}),

 /* Candles */
 candles:(params:{q?:string;page?:number;limit?:number})=>
  request<Paged<VaultCandleItem>&{summary:VaultCandleSummary;settings:{maxCandles:number;refillSeconds:number}}>(`/candles${query(params)}`),
 refillCandles:()=>request<{ok:true;updated:number}>('/candles',body('POST',{})),
 candleSettings:()=>request<{settings:VaultCandleSettings}>('/candles/settings'),
 saveCandleSettings:(payload:VaultCandleSettingsInput)=>
  request<{settings:VaultCandleSettings}>('/candles/settings',body('PUT',payload)),

 /* Leaderboard */
 leaderboard:(period:string,limit=50)=>
  request<{period:string;limit:number;since:string|null;items:VaultLeaderboardItem[]}>(`/leaderboard${query({period,limit})}`),
 removeFromLeaderboard:(period:string,userId:string)=>
  request<{ok:true}>(`/leaderboard/${encodeURIComponent(period)}/${encodeURIComponent(userId)}`,{method:'DELETE'}),

 /* Deleted accounts (churn log) */
 deletedAccounts:(params:{q?:string;page?:number;limit?:number})=>
  request<Paged<VaultDeletedAccountItem>>(`/deleted-accounts${query(params)}`),
 deleteDeletedAccount:(id:string)=>
  request<{ok:true}>(`/deleted-accounts/${encodeURIComponent(id)}`,{method:'DELETE'}),

 /* Logs & cron jobs */
 logs:(params:{level?:string;scope?:string;q?:string;limit?:number})=>
  request<VaultLogSnapshot>(`/logs${query(params)}`),
 clearLogs:()=>request<{ok:true}>('/logs',{method:'DELETE'}),

 /* Daily challenge scheduler */
 dailyChallenges:()=>request<{from:string;to:string;slots:VaultDailySlot[]}>('/daily-challenges'),
 saveDailyChallenge:(date:string,payload:{theme:string;questionIds:number[]})=>
  request<{slot:VaultDailySlot}>(`/daily-challenges/${encodeURIComponent(date)}`,body('PUT',payload)),
 deleteDailyChallenge:(date:string)=>
  request<{ok:true;date:string}>(`/daily-challenges/${encodeURIComponent(date)}`,{method:'DELETE'}),
 dailyLeaderboard:(date:string)=>
  request<{date:string;completed:number;items:VaultDailyBoardItem[]}>(`/daily-challenges/${encodeURIComponent(date)}/leaderboard`),

 /* Badges */
 badges:()=>request<{badges:VaultBadge[];recentUnlocks:VaultRecentUnlock[]}>('/badges'),
 createBadge:(payload:VaultBadgeInput)=>request<{badge:VaultBadge}>('/badges',body('POST',payload)),
 updateBadge:(id:string,payload:Partial<VaultBadgeInput>)=>request<{badge:VaultBadge}>(`/badges/${encodeURIComponent(id)}`,body('PATCH',payload)),
 deleteBadge:(id:string)=>request<{ok:true}>(`/badges/${encodeURIComponent(id)}`,{method:'DELETE'}),

 /* Morning digest email */
 emailCampaign:()=>request<VaultEmailCampaign>('/email-campaign'),
 saveEmailCampaign:(payload:EmailCampaignInput)=>request<VaultEmailCampaign>('/email-campaign',body('PUT',payload)),
 sendEmailCampaignTest:()=>request<{ok:true;to:string}>('/email-campaign/test',body('POST',{})),
 sendEmailCampaignNow:()=>request<VaultEmailSendResult>('/email-campaign/send',body('POST',{})),
 emailCampaignLog:(limit=25)=>request<{items:VaultEmailLogItem[]}>(`/email-campaign/log${query({limit})}`),

 /* One-off broadcast */
 sendBroadcastTest:(payload:VaultBroadcastInput)=>request<{ok:true;to:string}>('/email-campaign/broadcast/test',body('POST',payload)),
 sendBroadcast:(payload:VaultBroadcastInput)=>request<VaultBroadcastResult>('/email-campaign/broadcast',body('POST',payload)),
 retryBroadcast:(id:string)=>request<VaultBroadcastResult>(`/email-campaign/broadcast/${encodeURIComponent(id)}/retry`,body('POST',{})),

 /* Shared mail design (HTML + CSS) */
 saveMailDesign:(payload:{html:string;css:string})=>request<{template:VaultMailDesign}>('/email-campaign/design',body('PUT',payload)),
 resetMailDesign:()=>request<{template:VaultMailDesign}>('/email-campaign/design/reset',body('POST',{})),
};
