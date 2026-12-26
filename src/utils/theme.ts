/** Light/dark theme. The choice lives in localStorage and is applied by toggling
 *  `.dark` on <html>; an inline script in the document head applies it before
 *  first paint so there is no flash (see routes/__root.tsx). */
export type Theme='light'|'dark';

export const THEME_KEY='gkb-theme';

/** What the page should show right now: the saved choice, else the system setting. */
export const currentTheme=():Theme=>{
 try{
  const saved=localStorage.getItem(THEME_KEY);
  if(saved==='light'||saved==='dark')return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
 }catch{return 'light'}
};

const apply=(t:Theme)=>{
 document.documentElement.classList.toggle('dark',t==='dark');
};

/** Flip the theme, remember it, and update the page. */
export const toggleTheme=():Theme=>{
 const next:Theme=currentTheme()==='dark'?'light':'dark';
 try{localStorage.setItem(THEME_KEY,next)}catch{/* storage unavailable */}
 apply(next);
 return next;
};

/** Script injected into <head> to set the theme before paint. Keep in sync with the util above.
 *  It only toggles the class; `color-scheme` comes from the stylesheet so SSR and the client agree. */
export const THEME_SCRIPT=`(function(){try{var k='${THEME_KEY}';var s=localStorage.getItem(k);var t=(s==='light'||s==='dark')?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}})()`;
