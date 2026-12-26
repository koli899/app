import {badgesController} from '../controllers/badges.controller';

/**
 * Routes: map /api/badges/* to controllers.
 * Thin TanStack Start route files src/routes/api/badges.ts and src/routes/api/badges/$.ts delegate here.
 * Users can only GET; writes need the admin key (checked in the controller).
 */
function actionOf(request:Request){
 const path=new URL(request.url).pathname.replace(/\/+$/,'');
 const marker='/api/badges';
 if(!path.endsWith(marker)&&!path.includes(`${marker}/`))return null;
 const raw=path.slice(path.indexOf(marker)+marker.length).replace(/^\/+/,'');
 try{return decodeURIComponent(raw)}catch{return raw}
}

const notFound=()=>Response.json({field:'form',message:'Not found.'},{status:404});

/** A single badge id is one path segment with no slashes. */
const idOf=(action:string)=>action&&!action.includes('/')?action:null;

export const badgesRoutes={
 GET(request:Request){
  const action=actionOf(request);
  if(action==='')return badgesController.list(request);
  const id=action===null?null:idOf(action);
  if(!id)return notFound();
  return badgesController.get(request,id);
 },
 POST(request:Request){
  const action=actionOf(request);
  if(action==='')return badgesController.create(request);
  return notFound();
 },
 PATCH(request:Request){
  const action=actionOf(request);
  const id=action===null?null:idOf(action);
  if(!id)return notFound();
  return badgesController.update(request,id,false);
 },
 PUT(request:Request){
  const action=actionOf(request);
  const id=action===null?null:idOf(action);
  if(!id)return notFound();
  return badgesController.update(request,id,true);
 },
 DELETE(request:Request){
  const action=actionOf(request);
  const id=action===null?null:idOf(action);
  if(!id)return notFound();
  return badgesController.remove(request,id);
 },
};
