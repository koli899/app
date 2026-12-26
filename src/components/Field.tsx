import {useId} from 'react';
import type {InputHTMLAttributes} from 'react';

// The error lives outside the <label> (linked with aria-describedby) so the
// input's accessible name stays just the label text while an error is shown.
export const Field=({label,error,...p}:InputHTMLAttributes<HTMLInputElement>&{label:string;error?:string})=>{
 const errId=useId();
 return(
  <div>
   <label className="block">
    <span className="font-bold">{label}</span>
    <input {...p} aria-invalid={!!error} aria-describedby={error?errId:undefined} className={`mt-1 w-full rounded-2xl border-2 bg-white px-4 py-4 text-lg outline-none focus:border-ink ${error?'border-coral':'border-ink/20'}`}/>
   </label>
   {error&&<span id={errId} role="alert" className="mt-2 inline-block rounded-lg bg-coral/25 px-2 py-1 text-sm font-bold">{error}</span>}
  </div>
 );
};
