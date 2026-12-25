import {createFileRoute} from '@tanstack/react-router';

// Unknown paths are redirected home by the app shell (src/App.tsx), matching the
// old catch-all route. This file only makes sure the router matches them.
export const Route=createFileRoute('/$')({
 component:()=>null,
});
