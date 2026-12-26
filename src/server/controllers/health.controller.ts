import {pingDatabase} from '../db';

/** Controllers (C in MVC): request/response handling and business logic. */
export const healthController={
 async check(){
  try{
   await pingDatabase();
   return Response.json({status:'ok',database:'connected'});
  }catch(err){
   console.error('[health] database unreachable:',err instanceof Error?err.message:err);
   return Response.json({status:'error',database:'unreachable'},{status:503});
  }
 },
};
