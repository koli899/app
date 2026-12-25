import type {Player,Stats} from '../../types';
import {getUser} from '../../utils/session';
export type Period='d'|'w'|'a';
export interface Row extends Player{me?:boolean}
export const ranked=(ps:Player[],k:Period,s:Stats):Row[]=>{
 const rows:Row[]=[...ps];
 if(s.games>0)rows.push({n:getUser()?.username??'You',e:'😎',d:s.best,w:s.totalScore,a:s.totalScore,me:true});
 return rows.sort((a,b)=>b[k]-a[k]);
};
