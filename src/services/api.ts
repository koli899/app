import type {Player,Question} from '../types';
import questions from '../data/questions.json';
import board from '../data/leaderboard.json';
/** Swap `api` for an HTTP implementation of GameApi when the backend exists. */
export interface GameApi{getQuestions():Promise<Question[]>;getLeaderboard():Promise<Player[]>}
export const localApi:GameApi={getQuestions:async()=>questions as unknown as Question[],getLeaderboard:async()=>board};
export const api:GameApi=localApi;
