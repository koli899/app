import {VAULT_API} from '../../utils/vault';
import {badgesController} from '../controllers/badges.controller';
import {dailyAdminController} from '../controllers/dailyAdmin.controller';
import {mailAdminController} from '../controllers/mailAdmin.controller';
import {unsubscribeController} from '../controllers/unsubscribe.controller';
import {vaultController} from '../controllers/vault.controller';
import {vaultAuthController} from '../controllers/vaultAuth.controller';
import {clearVaultSessionCookie,getVaultSession} from '../utils/adminSession';

/**
 * Routes: map the hidden control-room API prefix to controllers.
 * Thin TanStack route files src/routes/api/x7k2m9q4v8.ts and .../$.ts delegate here.
 * Every data action requires the owner's OTP session cookie (never ADMIN_API_KEY).
 */

const notFound=()=>Response.json({field:'form',message:'Not found.'},{status:404,headers:{'Cache-Control':'no-store'}});

function actionOf(request:Request){
 const path=new URL(request.url).pathname.replace(/\/+$/,'');
 if(!path.startsWith(VAULT_API))return null;
 const raw=path.slice(VAULT_API.length).replace(/^\/+/,'');
 try{return decodeURIComponent(raw)}catch{return raw}
}

function segments(action:string){
 return action.split('/').filter(Boolean);
}

function parseId(value:string|undefined){
 return value&&/^\d+$/.test(value)?value:null;
}

const NO_STORE={'Cache-Control':'no-store'};

function sessionDenied(request:Request){
 return Response.json(
  {field:'form',message:'Your control room session has expired. Log in again.'},
  {status:401,headers:{...NO_STORE,'Set-Cookie':clearVaultSessionCookie(request)}},
 );
}

/** Wraps every data action so the session is checked before touching the database. */
async function guarded(request:Request,run:()=>Response|Promise<Response>){
 if(!(await getVaultSession(request)))return sessionDenied(request);
 return run();
}

export const vaultRoutes={
 GET(request:Request){
  const action=actionOf(request);
  if(action===null)return notFound();
  if(action==='auth/session')return vaultAuthController.session(request);
  // Public: clicked from an email, so it is authorised by the signed link, not a session.
  if(action==='unsubscribe')return unsubscribeController.handle(request);
  const parts=segments(action);
  return guarded(request,()=>{
   if(parts.length===0)return notFound();
   if(parts.length===1){
    switch(parts[0]){
     case 'overview':return vaultController.overview();
     case 'users':return vaultController.listUsers(request);
     case 'questions':return vaultController.listQuestions(request);
     case 'candles':return vaultController.listCandles(request);
     case 'leaderboard':return vaultController.listLeaderboard(request);
     case 'badges':return vaultController.listBadges();
      case 'deleted-accounts':return vaultController.listDeletedAccounts(request);
      case 'logs':return vaultController.listLogs(request);
      case 'daily-challenges':return dailyAdminController.list();
      case 'email-campaign':return mailAdminController.get();
     default:return notFound();
    }
   }
   if(parts.length===2&&parts[0]==='users')return vaultController.getUser(request,parts[1]);
    if(parts.length===3&&parts[0]==='daily-challenges'&&parts[2]==='leaderboard')return dailyAdminController.leaderboard(request,parts[1]);
    if(parts.length===2&&parts[0]==='candles'&&parts[1]==='settings')return vaultController.getCandleSettings();
    if(parts.length===2&&parts[0]==='email-campaign'&&parts[1]==='log')return mailAdminController.log(request);
   if(parts.length===2&&parts[0]==='questions'){
    const id=parseId(parts[1]);
    return id?vaultController.getQuestion(request,id):notFound();
   }
   return notFound();
  });
 },

 async POST(request:Request){
  const action=actionOf(request);
  if(action===null)return notFound();
  if(action==='auth/request-otp')return vaultAuthController.requestOtp(request);
  if(action==='auth/verify-otp')return vaultAuthController.verifyOtp(request);
  if(action==='auth/logout')return vaultAuthController.logout(request);
  const parts=segments(action);
  return guarded(request,()=>{
   if(parts.length===1){
    switch(parts[0]){
     case 'questions':return vaultController.createQuestion(request);
     case 'candles':return vaultController.refillCandles();
     case 'badges':return badgesController.create(request);
     default:return notFound();
    }
   }
   if(parts.length===3&&parts[0]==='users'&&parts[2]==='candles')return vaultController.setUserCandles(request,parts[1]);
   if(parts.length===3&&parts[0]==='users'&&parts[2]==='achievements')return vaultController.grantAchievement(request,parts[1]);
   if(parts.length===2&&parts[0]==='email-campaign'&&parts[1]==='test')return mailAdminController.test();
   if(parts.length===2&&parts[0]==='email-campaign'&&parts[1]==='send')return mailAdminController.sendNow();
   if(parts.length===3&&parts[0]==='email-campaign'&&parts[1]==='broadcast'&&parts[2]==='test')return mailAdminController.broadcastTest(request);
   if(parts.length===4&&parts[0]==='email-campaign'&&parts[1]==='broadcast'&&parts[3]==='retry')return mailAdminController.broadcastRetry(request,parts[2]);
   if(parts.length===2&&parts[0]==='email-campaign'&&parts[1]==='broadcast')return mailAdminController.broadcastSend(request);
   if(parts.length===3&&parts[0]==='email-campaign'&&parts[1]==='design'&&parts[2]==='reset')return mailAdminController.resetDesign();
   return notFound();
  });
 },

 async PATCH(request:Request){
  const action=actionOf(request);
  const parts=action===null?[]:segments(action);
  return guarded(request,()=>{
   if(parts.length===2&&parts[0]==='questions'){
    const id=parseId(parts[1]);
    return id?vaultController.updateQuestion(request,id):notFound();
   }
   if(parts.length===3&&parts[0]==='users'&&parts[2]==='candles')return vaultController.setUserCandles(request,parts[1]);
   if(parts.length===2&&parts[0]==='badges')return badgesController.update(request,parts[1],false);
   return notFound();
  });
 },

 async PUT(request:Request){
  const action=actionOf(request);
  const parts=action===null?[]:segments(action);
  return guarded(request,()=>{
   if(parts.length===2&&parts[0]==='questions'){
    const id=parseId(parts[1]);
    return id?vaultController.updateQuestion(request,id):notFound();
   }
   if(parts.length===2&&parts[0]==='badges')return badgesController.update(request,parts[1],true);
    if(parts.length===2&&parts[0]==='candles'&&parts[1]==='settings')return vaultController.updateCandleSettings(request);
    if(parts.length===2&&parts[0]==='daily-challenges')return dailyAdminController.save(request,parts[1]);
    if(parts.length===1&&parts[0]==='email-campaign')return mailAdminController.save(request);
    if(parts.length===2&&parts[0]==='email-campaign'&&parts[1]==='design')return mailAdminController.saveDesign(request);
   return notFound();
  });
 },

 async DELETE(request:Request){
  const action=actionOf(request);
  const parts=action===null?[]:segments(action);
  return guarded(request,()=>{
   if(parts.length===2&&parts[0]==='users')return vaultController.deleteUser(request,parts[1]);
   if(parts.length===4&&parts[0]==='users'&&parts[2]==='achievements'){
    return vaultController.revokeAchievement(request,parts[1],parts[3]);
   }
   if(parts.length===2&&parts[0]==='questions'){
    const id=parseId(parts[1]);
    return id?vaultController.deleteQuestion(request,id):notFound();
   }
   if(parts.length===3&&parts[0]==='leaderboard')return vaultController.removeFromLeaderboard(request,parts[1],parts[2]);
   if(parts.length===2&&parts[0]==='badges')return badgesController.remove(request,parts[1]);
   if(parts.length===2&&parts[0]==='deleted-accounts')return vaultController.deleteDeletedAccount(request,parts[1]);
   if(parts.length===1&&parts[0]==='logs')return vaultController.clearLogs();
    if(parts.length===2&&parts[0]==='daily-challenges')return dailyAdminController.remove(request,parts[1]);
   return notFound();
  });
 },
};

