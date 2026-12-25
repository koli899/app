import {useAsync} from '../../hooks/useAsync';
import {badgesApi} from '../../services/badges';
import {loadStats} from '../../utils/storage';
import {BADGES} from './badges';

export interface Achievement{
 id:string;emoji:string;name:string;desc:string;group:string;unlocked:boolean;
}

/**
 * The player's achievement list: the code catalog with unlock flags computed
 * from their all-time stats, plus any extra badges an admin added on the server
 * (kept, so the admin-managed badge system still shows up here).
 */
export function useAchievements():Achievement[]{
 const s=loadStats();
 const {data:serverBadges}=useAsync(badgesApi.getBadges);
 const extras=(serverBadges??[]).filter(b=>!BADGES.some(l=>l.id===b.id));
 return [
  ...BADGES.map(b=>({id:b.id,emoji:b.emoji,name:b.name,desc:b.desc,group:b.group,unlocked:b.test(s)})),
  ...extras.map(b=>({id:b.id,emoji:b.emoji,name:b.name,desc:b.description,group:'Extras',unlocked:b.unlocked})),
 ];
}
