import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {VAULT_OTP_TTL_SECONDS} from '../../utils/vault';

// Server-side env: load .env when the hosting environment hasn't provided values.
const envFile=resolve(process.cwd(),'.env');
if(existsSync(envFile))process.loadEnvFile(envFile);

const read=(name:string)=>process.env[name]?.trim()??'';

const ownerEmail=(read('ADMIN_EMAIL')||'tusharkoli899@gmail.com').toLowerCase();
const resendApiKey=read('RESEND_API_KEY');
const smtpPortRaw=Number(read('SMTP_PORT')||'587');
const smtpPort=Number.isFinite(smtpPortRaw)&&smtpPortRaw>0?smtpPortRaw:587;
const smtpSecureRaw=read('SMTP_SECURE').toLowerCase();

/**
 * Owner-only control room settings.
 * - Only `ownerEmail` (default tusharkoli899@gmail.com) can request a login code.
 * - Mail goes through Resend (RESEND_API_KEY) or SMTP (SMTP_HOST, ...).
 * - Without either, local development writes the code to the server log only;
 *   production refuses to log in until mail is configured.
 */
export const vaultConfig={
 ownerEmail,
 mailFrom:read('MAIL_FROM')||(resendApiKey?'BrainRot Vault <onboarding@resend.dev>':`BrainRot Vault <${ownerEmail}>`),
 resendApiKey,
 smtpHost:read('SMTP_HOST'),
 smtpPort,
 smtpSecure:smtpSecureRaw?smtpSecureRaw==='true'||smtpSecureRaw==='1':smtpPort===465,
 smtpUser:read('SMTP_USER'),
 smtpPass:read('SMTP_PASS'),
 otpTtlSeconds:VAULT_OTP_TTL_SECONDS,
 isProduction:process.env.NODE_ENV==='production',
};
