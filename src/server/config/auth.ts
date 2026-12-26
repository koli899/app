import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

// Server-side env: load .env when the hosting environment hasn't provided values.
const envFile=resolve(process.cwd(),'.env');
if(existsSync(envFile))process.loadEnvFile(envFile);

const read=(name:string)=>process.env[name]?.trim()??'';

/** Google OAuth + session settings. Values come from .env (see .env.example). */
export const authConfig={
 googleClientId:read('GOOGLE_CLIENT_ID'),
 googleClientSecret:read('GOOGLE_CLIENT_SECRET'),
 googleRedirectUri:read('GOOGLE_REDIRECT_URI')||'http://localhost:3000/api/auth/callback/google',
 sessionSecret:read('SESSION_SECRET'),
 // Required for badge create/update/delete (see /api/badges). Sent as x-admin-key.
 adminApiKey:read('ADMIN_API_KEY'),
};

/** True when every setting needed for Google sign-in is present. */
export function isGoogleAuthConfigured(){
 return Boolean(authConfig.googleClientId&&authConfig.googleClientSecret&&authConfig.sessionSecret);
}
