export type Category='Science'|'Geography'|'History'|'Sports'|'Technology'|'Business'|'General Knowledge'|'Movies'|'Music'|'Food'|'Animals'|'Mythology';
export interface Question{id:string;question:string;category:Category;difficulty:'easy'|'medium'|'hard';options:Record<string,string>;correct:string;explanation?:string;image?:string;imageAlt?:string;hasImage?:boolean}
export interface Answer{questionId:string;choice:string|null;correct:boolean;ms:number;points:number}
export interface Stats{games:number;best:number;totalScore:number;correct:number;answered:number;bestStreak:number;perfects:number;recent:{score:number;correct:number;at:number}[]}
/** Signed-in player. `username` is '' until a new Google user completes profile setup. */
export interface User{id:string;username:string;email:string;avatar?:string}
