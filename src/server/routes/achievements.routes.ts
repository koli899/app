import {achievementsController} from '../controllers/achievements.controller';

/**
 * Routes: map /api/achievements/* to controllers.
 * Users can only GET (their own achievements); writes need the admin key.
 * Paths: `/api/achievements`, `/api/achievements/:badgeId`, `/api/achievements/:userId/:badgeId`.
 */
function actionOf(request:Request){
 const path=new URL(request.url).pathname.replace(/\/+$/,'');
 const marker='/api/achievements';
 if(!path.endsWith(marker)&&!path.includes(`${marker}/`))return null;
 const raw=path.slice(path.indexOf(marker)+marker.length).replace(/^\/+/,'');
 try{return decodeURIComponent(raw)}catch{return raw}
}

const segments=(action:string)=>action?action.split('/').filter(Boolean):[];
const notFound=()=>Response.json({field:'form',message:'Not found.'},{status:404});

export const achievementsRoutes={
 GET(request:Request){
  const parts=segments(actionOf(request)??'');
  if(parts.length===0)return achievementsController.list(request);
  if(parts.length===1)return achievementsController.get(request,parts[0]);
  return notFound();
 },
 POST(request:Request){
  const parts=segments(actionOf(request)??'');
  if(parts.length===0)return achievementsController.create(request);
  return notFound();
 },
 PATCH(request:Request){
  const parts=segments(actionOf(request)??'');
  if(parts.length===2)return achievementsController.update(request,parts[0],parts[1]);
  return notFound();
 },
 PUT(request:Request){
  const parts=segments(actionOf(request)??'');
  if(parts.length===2)return achievementsController.update(request,parts[0],parts[1]);
  return notFound();
 },
 DELETE(request:Request){
  const parts=segments(actionOf(request)??'');
  if(parts.length===2)return achievementsController.remove(request,parts[0],parts[1]);
  return notFound();
 },
};
