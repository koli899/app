import {dailyController} from '../controllers/daily.controller';

/**
 * Routes: map /api/daily/* actions to the daily challenge controller.
 * Thin TanStack Start route files src/routes/api/daily.ts and
 * src/routes/api/daily/$.ts delegate here.
 */
function actionOf(request:Request){
 const path=new URL(request.url).pathname.replace(/\/+$/,'');
 const marker='/api/daily';
 if(!path.endsWith(marker)&&!path.includes(`${marker}/`))return null;
 return path.slice(path.indexOf(marker)+marker.length).replace(/^\/+/,'');
}

const notFound=()=>Response.json({field:'form',message:'Not found.'},{status:404});

export const dailyRoutes={
 GET(request:Request){
  const action=actionOf(request);
  if(action==='')return dailyController.get(request);
  return notFound();
 },
 POST(request:Request){
  const action=actionOf(request);
  if(action==='start')return dailyController.start(request);
  if(action==='answer')return dailyController.answer(request);
  if(action==='finish')return dailyController.finish(request);
  return notFound();
 },
};
