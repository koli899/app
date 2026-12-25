/** Shared profile rules used by both the UI and the server. */

export const USER_RE=/^[A-Za-z0-9_]{3,20}$/;
export const MAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Avatars a player can pick during profile setup (emoji + accessible name). */
export const AVATARS=[
 {emoji:'🦊',name:'Fox'},{emoji:'🐼',name:'Panda'},{emoji:'🦁',name:'Lion'},{emoji:'🐙',name:'Octopus'},
 {emoji:'🐸',name:'Frog'},{emoji:'🦄',name:'Unicorn'},{emoji:'🐯',name:'Tiger'},{emoji:'🐨',name:'Koala'},
 {emoji:'🐵',name:'Monkey'},{emoji:'🐰',name:'Rabbit'},{emoji:'🐧',name:'Penguin'},{emoji:'🐻',name:'Bear'},
] as const;

/** True when the emoji is one of the allowed avatars. */
export function isAvatar(value:string):boolean{
 return AVATARS.some(a=>a.emoji===value);
}
