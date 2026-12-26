import {verifyUnsubscribeToken} from '../utils/mailToken';
import * as mailModel from '../models/mail.model';

/**
 * Public "unsubscribe" landing page. Nobody is signed in when they click the
 * link in an email, so the HMAC in the URL is what proves it is really them.
 * Opting out stops the daily digest and broadcasts for that player.
 */

function page(title:string,message:string,tone:'ok'|'err',backUrl:string){
 const accent=tone==='ok'?'#C7F36B':'#FF795E';
 const badge=tone==='ok'?'Unsubscribed':'Link problem';
 const body=`<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · BrainRot</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#F5F0E6;font-family:Arial,Helvetica,sans-serif;color:#24251F">
 <div style="width:100%;max-width:460px">
  <p style="margin:0 0 12px;font-size:22px;font-weight:800;letter-spacing:-.4px">BrainRot <span style="color:#FF795E">Rapid Fire</span></p>
  <div style="background:#FFFFFF;border:2px solid #24251F;border-radius:24px;padding:24px;box-shadow:6px 6px 0 #24251F">
   <span style="display:inline-block;background:${accent};border:2px solid #24251F;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase">${badge}</span>
   <h1 style="margin:14px 0 0;font-size:24px;font-weight:800;line-height:1.2">${title}</h1>
   <p style="margin:10px 0 0;font-size:15px;line-height:1.55;color:#3F4038">${message}</p>
   <p style="margin:20px 0 0">
    <a href="${backUrl}" style="display:inline-block;background:#24251F;color:#F5F0E6;border:2px solid #24251F;border-radius:999px;padding:11px 22px;font-size:14px;font-weight:800;text-decoration:none">Back to BrainRot &rarr;</a>
   </p>
  </div>
 </div>
</body>
</html>`;
 return new Response(body,{status:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}

export const unsubscribeController={
 async handle(request:Request){
  const url=new URL(request.url);
  const home=url.origin;
  const userId=url.searchParams.get('u')??'';
  const token=url.searchParams.get('token')??'';

  if(!verifyUnsubscribeToken(userId,token)){
   return page('We could not verify that link',"The unsubscribe link looks broken or incomplete. Open it straight from the email, or reply and we'll sort it out.",'err',home);
  }

  try{
   const current=await mailModel.isEmailOptOut(userId);
   if(current===null){
    return page('We could not find that account',"That unsubscribe link doesn't match a player here. You can ignore it, or reply and we'll help.",'err',home);
   }
   if(current){
    return page('Already unsubscribed',"You're already off the list, so no more daily mails will be sent to this address.",'ok',home);
   }
   await mailModel.setEmailOptOut(userId,true);
   return page("You're unsubscribed","No more daily mails or announcements will be sent to this address. You can still play any time — just sign in with this email.",'ok',home);
  }catch(err){
   console.error('[unsubscribe] failed:',err instanceof Error?err.message:err);
   return page('Something went wrong',"We couldn't update your preference just now. Please try the link again in a bit.",'err',home);
  }
 },
};
