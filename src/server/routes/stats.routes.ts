import {statsController} from '../controllers/stats.controller';

/**
 * Routes: map /api/stats/* actions to controllers.
 * Thin TanStack Start route files src/routes/api/stats.ts and src/routes/api/stats/$.ts delegate here.
 */
function actionOf(request:Request){
 const path=new URL(request.url).pathname.replace(/\/+$/,'');
 const marker='/api/stats';
 if(!path.endsWith(marker)&&!path.includes(`${marker}/`))return null;
 return path.slice(path.indexOf(marker)+marker.length).replace(/^\/+/,'');
}

const notFound=()=>Response.json({field:'form',message:'Not found.'},{status:404});

export const statsRoutes={
 GET(request:Request){
  const action=actionOf(request);
  if(action==='')return statsController.get(request);
  return notFound();
 },
 POST(request:Request){
  const action=actionOf(request);
  if(action==='start')return statsController.start(request);
  if(action==='answer')return statsController.recordAnswer(request);
  if(action==='finish')return statsController.finish(request);
  return notFound();
 },
};
