import type {Question} from '../types';
import questions from '../data/questions.json';
/** Swap `api` for an HTTP implementation of GameApi when the backend exists. */
export interface GameApi{getQuestions():Promise<Question[]>}
export const localApi:GameApi={getQuestions:async()=>questions as unknown as Question[]};
export const api:GameApi=localApi;
