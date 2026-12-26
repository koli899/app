/** Light/dark theme. The choice lives in localStorage and is applied by toggling
 *  `.dark` on <html>; an inline script in the document head applies it before
 *  first paint so there is no flash (see routes/__root.tsx).
 *
 *  First visit is always light; the system setting is ignored. A player can
 *  switch to dark with the toggle and that choice is remembered. */
export type Theme='light'|'dark';

export const THEME_KEY='gkb-theme';

/** What the page should show right now: the saved choice, else light. */
export const currentTheme=():Theme=>{
 try{
  return localStorage.getItem(THEME_KEY)==='dark'?'dark':'light';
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
export const THEME_SCRIPT=`(function(){try{if(localStorage.getItem('${THEME_KEY}')==='dark')document.documentElement.classList.add('dark')}catch(e){}})()`;
