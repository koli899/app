import {pingDatabase} from '../db';
import {cacheBackend} from '../utils/cache';

/** Controllers (C in MVC): request/response handling and business logic. */
export const healthController={
 async check(){
  try{
   await pingDatabase();
   return Response.json({status:'ok',database:'connected',cache:cacheBackend()});
  }catch(err){
   console.error('[health] database unreachable:',err instanceof Error?err.message:err);
   return Response.json({status:'error',database:'unreachable',cache:cacheBackend()},{status:503});
  }
 },
};
