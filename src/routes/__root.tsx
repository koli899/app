import type {ReactNode} from 'react';
import {HeadContent,Scripts,createRootRoute} from '@tanstack/react-router';
import App from '../App';
import appCss from '../index.css?url';
import {THEME_SCRIPT} from '../utils/theme';

const FAVICON="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>⚡</text></svg>";

export const Route=createRootRoute({
 head:()=>({
  meta:[
   {charSet:'UTF-8'},
   {name:'viewport',content:'width=device-width,initial-scale=1'},
   {title:'GK BLITZ'},
   {name:'theme-color',content:'#F5F0E6'},
  ],
  links:[
   {rel:'icon',href:FAVICON},
   {rel:'preconnect',href:'https://fonts.googleapis.com'},
   {rel:'preconnect',href:'https://fonts.gstatic.com',crossOrigin:''},
   {rel:'stylesheet',href:'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=DM+Sans:wght@400;500;700&display=swap'},
   {rel:'stylesheet',href:appCss},
  ],
 }),
 component:RootComponent,
});

function RootComponent(){
 return(
  <RootDocument>
   <App/>
  </RootDocument>
 );
}

function RootDocument({children}:Readonly<{children:ReactNode}>){
 return(
  <html lang="en" suppressHydrationWarning>
   <head><HeadContent/><script dangerouslySetInnerHTML={{__html:THEME_SCRIPT}}/></head>
   <body>{children}<Scripts/></body>
  </html>
 );
}
