import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {defineConfig} from 'drizzle-kit';

const envFile=resolve(process.cwd(),'.env');
if(!process.env.DATABASE_URL&&existsSync(envFile))process.loadEnvFile(envFile);

export default defineConfig({
 schema:'./src/server/db/schema/index.ts',
 out:'./drizzle',
 dialect:'postgresql',
 dbCredentials:{url:process.env.DATABASE_URL!},
});
