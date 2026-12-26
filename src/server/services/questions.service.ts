import type {Question} from '../db/schema';

/** Shared question shaping for the player APIs (bank + daily challenge). */

const OPTION_KEYS=['a','b','c','d'];

/** Fisher-Yates, so the correct answer is not always option "a". */
export function shuffle<T>(items:T[]):T[]{
 const out=[...items];
 for(let i=out.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [out[i],out[j]]=[out[j],out[i]];
 }
 return out;
}

/**
 * The table stores one correct answer plus three wrong ones. The UI wants four
 * lettered options with the correct key, so the order is shuffled here and the
 * correct answer is mapped to whichever letter it landed on.
 */
export function buildQuestionOptions(row:Question){
 const ordered=shuffle([row.correctAnswer,...row.incorrectAnswers]);
 const options:Record<string,string>={};
 let correct=OPTION_KEYS[0];
 ordered.forEach((text,index)=>{
  const key=OPTION_KEYS[index];
  options[key]=text;
  if(text===row.correctAnswer)correct=key;
 });
 return{options,correct};
}

export function publicQuestion(row:Question,withImages:boolean){
 const{options,correct}=buildQuestionOptions(row);
 const item:Record<string,unknown>={
  id:String(row.id),
  question:row.question.text,
  category:row.category,
  difficulty:row.difficulty,
  options,
  correct,
  explanation:row.explanation,
  hasImage:!!row.image,
 };
 // The base64 image is only sent when asked for: it keeps the plain list light.
 if(withImages){
  item.image=row.image;
  item.imageAlt=row.imageAlt;
 }
 return item;
}
