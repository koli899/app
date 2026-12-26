import {createFileRoute} from '@tanstack/react-router';
import {vaultRoutes} from '../../../server/routes/vault.routes';

// Owner-only control room API. Every data route checks the OTP session cookie.
export const Route=createFileRoute('/api/x7k2m9q4v8/$')({
 server:{
  handlers:{
   GET:({request})=>vaultRoutes.GET(request),
   POST:({request})=>vaultRoutes.POST(request),
   PATCH:({request})=>vaultRoutes.PATCH(request),
   PUT:({request})=>vaultRoutes.PUT(request),
   DELETE:({request})=>vaultRoutes.DELETE(request),
  },
 },
});
