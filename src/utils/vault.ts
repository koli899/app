/**
 * Hidden owner-only control room ("Vault") path constants shared by the UI and server.
 * The page and API deliberately use a non-obvious slug and are never linked from the
 * player app. Real protection comes from the email OTP session, not the path.
 */
export const VAULT_PATH='/x7k2m9q4v8';
export const VAULT_API='/api/x7k2m9q4v8';

/** One-time code rules (server + login screen copy). */
export const VAULT_OTP_LENGTH=6;
export const VAULT_OTP_TTL_SECONDS=10*60;
export const VAULT_OTP_RESEND_SECONDS=30;
export const VAULT_OTP_MAX_ATTEMPTS=5;
export const VAULT_SESSION_TTL_MS=12*60*60*1000;
