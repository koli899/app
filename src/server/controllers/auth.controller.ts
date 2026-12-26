import {isAvatar,USER_RE} from '../../utils/profile';
import {googleRedirectUri,isGoogleAuthConfigured} from '../config/auth';
import type {User} from '../db/schema';
import * as deletedAccountsModel from '../models/deletedAccounts.model';
import * as usersModel from '../models/users.model';
import {getUser,invalidateLeaderboard,invalidateUser} from '../services/cache.service';
import {exchangeGoogleCode,fetchGoogleProfile,googleAuthorizeUrl} from '../services/google';
import {pgError} from '../utils/postgres';
import {
 clearSessionCookie,clearStateCookie,createOAuthState,createSessionCookie,createStateCookie,
 getSessionUserId,readStateCookie,
} from '../utils/session';

type ErrorField='username'|'avatar'|'form';

/** Public user shape sent to the browser (never includes internal fields). */
function publicUser(user:User){
 return {id:user.id,username:user.username??'',email:user.email,avatar:user.avatar??''};
}

function jsonError(status:number,field:ErrorField,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

function redirectTo(location:string,cookies:string[]=[]){
 const headers=new Headers();
 headers.set('Location',location);
 headers.set('Cache-Control','no-store');
 for(const cookie of cookies)headers.append('Set-Cookie',cookie);
 return new Response(null,{status:302,headers});
}

function fail(request:Request,code:string){
 return redirectTo(`/?authError=${code}`,[clearStateCookie(request)]);
}

const sessionMissing=()=>jsonError(401,'form','Log in with Google to continue.');

/**
 * Auth controller: Google OAuth sign-up/sign-in, the in-game profile setup
 * (username + avatar) and session lookup/logout. Works with the signed
 * httpOnly session cookie from utils/session.ts.
 */
export const authController={
 /** GET /api/auth/google — redirects to Google's consent screen. */
 googleStart(request:Request){
  if(!isGoogleAuthConfigured()){
   console.error('[auth] Google sign-in is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and SESSION_SECRET in .env, then restart the server.');
   return redirectTo('/?authError=config');
  }
  const state=createOAuthState();
  return redirectTo(googleAuthorizeUrl(state,googleRedirectUri(request)),[createStateCookie(request,state)]);
 },

 /** GET /api/auth/google/callback — verifies state, signs in (or creates) the Google user. */
 async googleCallback(request:Request){
  const url=new URL(request.url);
  const error=url.searchParams.get('error');
  if(error)return fail(request,error==='access_denied'?'cancelled':'google');

  const state=url.searchParams.get('state')??'';
  const cookieState=readStateCookie(request)??'';
  if(!state||!cookieState||state!==cookieState)return fail(request,'state');

  const code=url.searchParams.get('code');
  if(!code)return fail(request,'google');
  if(!isGoogleAuthConfigured()){
   console.error('[auth] Google sign-in callback received, but Google OAuth env values are missing.');
   return fail(request,'config');
  }

  try{
   const accessToken=await exchangeGoogleCode(code,googleRedirectUri(request));
   const profile=await fetchGoogleProfile(accessToken);
   if(!profile.emailVerified)return fail(request,'email');

   let user=await usersModel.findUserByGoogleId(profile.sub);
   if(!user){
    const existing=await usersModel.findUserByEmail(profile.email);
    if(existing){
     // Google says this email is verified. Refuse if it is tied to another Google account.
     if(existing.googleId&&existing.googleId!==profile.sub){
      console.error('[auth] Google account does not match the linked account for this email.');
      return fail(request,'google');
     }
     user=existing.googleId?existing:await usersModel.linkGoogleId(existing.id,profile.sub);
    }else{
     try{
      user=await usersModel.createGoogleUser({googleId:profile.sub,email:profile.email});
     }catch(err){
      if(pgError(err).code!=='23505')throw err;
      // Same account was created by a parallel request; pick it up.
      const raced=await usersModel.findUserByGoogleId(profile.sub)??await usersModel.findUserByEmail(profile.email);
      if(!raced)throw err;
      user=raced.googleId?raced:await usersModel.linkGoogleId(raced.id,profile.sub);
     }
    }
   }

   await invalidateUser(user.id);
   return redirectTo('/',[clearStateCookie(request),createSessionCookie(request,user.id)]);
  }catch(err){
   console.error('[auth] Google sign-in failed:',err instanceof Error?err.message:err);
   return fail(request,'google');
  }
 },

 /** GET /api/auth/me — current user from the session cookie, or null. */
 async me(request:Request){
  const userId=getSessionUserId(request);
  if(!userId)return Response.json({user:null},{headers:{'Cache-Control':'no-store'}});
  try{
   const user=await getUser(userId);
   if(!user)return Response.json({user:null},{headers:{'Cache-Control':'no-store','Set-Cookie':clearSessionCookie(request)}});
   return Response.json({user:publicUser(user)},{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   console.error('[auth] session lookup failed:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not load your session. Try again.');
  }
 },

 /** POST /api/auth/setup — sets username + avatar for a new Google user. */
 async setup(request:Request){
  const userId=getSessionUserId(request);
  if(!userId)return sessionMissing();

  let payload:unknown;
  try{payload=await request.json()}catch{return jsonError(400,'form','Send a JSON body with a username and avatar.')}
  const body=(payload&&typeof payload==='object'?payload:{}) as {username?:unknown;avatar?:unknown};
  const username=typeof body.username==='string'?body.username.trim():'';
  const avatar=typeof body.avatar==='string'?body.avatar:'';

  if(!USER_RE.test(username))return jsonError(400,'username','Use 3 to 20 letters, numbers or underscores.');
  if(!isAvatar(avatar))return jsonError(400,'avatar','Pick an avatar to continue.');

  try{
   const existing=await getUser(userId);
   if(!existing)return sessionMissing();
   if(existing.username)return jsonError(409,'form','Your profile is already set up.');
   const updated=await usersModel.completeUserProfile(userId,{username,avatar});
   if(!updated)return jsonError(409,'form','Your profile is already set up.');
   await invalidateUser(updated.id);
   return Response.json({user:publicUser(updated)});
  }catch(err){
   if(pgError(err).code==='23505')return jsonError(409,'username','That username is taken. Try another one.');
   console.error('[auth] profile setup failed:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not save your profile. Try again.');
  }
 },

 /** POST /api/auth/logout — clears the session cookie. */
 logout(request:Request){
  return Response.json({ok:true},{headers:{'Set-Cookie':clearSessionCookie(request),'Cache-Control':'no-store'}});
 },

 /**
  * POST /api/auth/delete — permanently deletes the signed-in player's account.
  * Their username + email are kept in the `deleted_accounts` churn log; all
  * other data is removed. The session cookie is cleared so the browser forgets
  * the (now gone) user.
  */
 async deleteAccount(request:Request){
  const userId=getSessionUserId(request);
  if(!userId)return sessionMissing();
  try{
   await deletedAccountsModel.deleteAccount(userId);
   await invalidateUser(userId);
   await invalidateLeaderboard(userId);
   return Response.json({ok:true},{headers:{'Set-Cookie':clearSessionCookie(request),'Cache-Control':'no-store'}});
  }catch(err){
   console.error('[auth] account deletion failed:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not delete your account. Try again.');
  }
 },
};
