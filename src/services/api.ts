import type {Question} from '../types';
import {QUESTIONS_PER_GAME} from '../utils/scoring';
import {questionsApi} from './questions';

/**
 * The game's data source. `getQuestions` returns the pool for one round; the
 * store then reshuffles and trims it. Backed by GET /api/questions.
 */
export interface GameApi{getQuestions():Promise<Question[]>}

export const httpApi:GameApi={
 getQuestions:async()=>{
  // A fresh random batch of exactly one round, pictures included.
  const{items}=await questionsApi.list({count:QUESTIONS_PER_GAME,withImages:true});
  return items;
 },
};

export const api:GameApi=httpApi;
