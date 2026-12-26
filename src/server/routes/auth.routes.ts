import {authController} from '../controllers/auth.controller';

/**
 * Routes: map /api/auth/* actions to controllers.
 * Thin TanStack Start route file src/routes/api/auth/$.ts delegates here.
 * Google callback lives at /api/auth/callback/google (matches GOOGLE_REDIRECT_URI).
 */
function actionOf(request:Request){
 const path=new URL(request.url).pathname.replace(/\/+$/,'');
 const marker='/api/auth/';
 const index=path.indexOf(marker);
 return index<0?'':path.slice(index+marker.length);
}

const notFound=()=>Response.json({field:'form',message:'Not found.'},{status:404});

export const authRoutes={
 GET(request:Request){
  const action=actionOf(request);
  if(action==='google')return authController.googleStart(request);
  // Google redirects to GOOGLE_REDIRECT_URI; `/google/callback` is kept as an alias.
  if(action==='callback/google'||action==='google/callback')return authController.googleCallback(request);
  if(action==='me')return authController.me(request);
  return notFound();
 },
 POST(request:Request){
  const action=actionOf(request);
  if(action==='setup')return authController.setup(request);
  if(action==='logout')return authController.logout(request);
  if(action==='delete')return authController.deleteAccount(request);
  return notFound();
 },
};
