import {createFileRoute} from '@tanstack/react-router';

// Owner-only control room (hidden, never linked from the player app).
// App.tsx renders the Vault page for this pathname; the component stays empty.
export const Route=createFileRoute('/x7k2m9q4v8')({
 head:()=>({
  meta:[
   {title:'Vault'},
   {name:'robots',content:'noindex,nofollow,noarchive'},
  ],
 }),
 component:()=>null,
});
