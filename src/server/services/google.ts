import {authConfig} from '../config/auth';

/** Google OAuth 2.0 + OpenID Connect calls (no external SDK). */

export interface GoogleProfile{
 sub:string;
 email:string;
 emailVerified:boolean;
 name:string|null;
 picture:string|null;
}

/** Builds the Google consent-screen URL for the authorization-code flow. */
export function googleAuthorizeUrl(state:string,redirectUri:string){
 const params=new URLSearchParams({
  client_id:authConfig.googleClientId,
  redirect_uri:redirectUri,
  response_type:'code',
  scope:'openid email profile',
  state,
  prompt:'select_account',
 });
 return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/** Exchanges the one-time authorization code for a Google access token. */
export async function exchangeGoogleCode(code:string,redirectUri:string):Promise<string>{
 const res=await fetch('https://oauth2.googleapis.com/token',{
  method:'POST',
  headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},
  body:new URLSearchParams({
   code,
   client_id:authConfig.googleClientId,
   client_secret:authConfig.googleClientSecret,
   redirect_uri:redirectUri,
   grant_type:'authorization_code',
  }),
 });
 if(!res.ok){
  const body=await res.text().catch(()=> '');
  console.error('[auth] Google token exchange failed:',res.status,body.slice(0,300));
  throw new Error('google_token_exchange_failed');
 }
 const data=await res.json() as {access_token?:string};
 if(!data.access_token)throw new Error('google_access_token_missing');
 return data.access_token;
}

/** Reads the signed-in Google account's profile from the OpenID userinfo endpoint. */
export async function fetchGoogleProfile(accessToken:string):Promise<GoogleProfile>{
 const res=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
  headers:{Authorization:`Bearer ${accessToken}`,Accept:'application/json'},
 });
 if(!res.ok){
  console.error('[auth] Google userinfo failed:',res.status);
  throw new Error('google_userinfo_failed');
 }
 const data=await res.json() as {sub?:string;email?:string;email_verified?:boolean;name?:string;picture?:string};
 if(!data.sub||!data.email)throw new Error('google_profile_incomplete');
 return{
  sub:data.sub,
  email:data.email.trim().toLowerCase(),
  emailVerified:data.email_verified===true,
  name:data.name??null,
  picture:data.picture??null,
 };
}
