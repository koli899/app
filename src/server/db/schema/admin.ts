import {index,integer,pgTable,timestamp,uuid,varchar} from 'drizzle-orm/pg-core';

/**
 * One-time codes for the owner-only control room (Vault).
 *
 * - Only the SHA-256 HMAC of the 6-digit code is stored, never the code itself.
 * - A code is single-use (`consumedAt`), expires after 10 minutes and is locked
 *   after a few wrong guesses (`attempts`).
 * - Requesting a new code marks the older open codes as consumed.
 */
export const adminOtps=pgTable('admin_otps',{
 id:uuid('id').primaryKey().defaultRandom(),
 email:varchar('email',{length:254}).notNull(),
 codeHash:varchar('code_hash',{length:64}).notNull(),
 expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),
 attempts:integer('attempts').notNull().default(0),
 consumedAt:timestamp('consumed_at',{withTimezone:true}),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 index('admin_otps_email_created_idx').on(t.email,t.createdAt),
]);

export type AdminOtp=typeof adminOtps.$inferSelect;
export type NewAdminOtp=typeof adminOtps.$inferInsert;

/**
 * Server-side control-room sessions. The signed cookie carries the session id;
 * logging out sets `revokedAt` so a copied cookie stops working immediately.
 */
export const adminSessions=pgTable('admin_sessions',{
 id:uuid('id').primaryKey().defaultRandom(),
 email:varchar('email',{length:254}).notNull(),
 expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),
 revokedAt:timestamp('revoked_at',{withTimezone:true}),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 index('admin_sessions_expires_idx').on(t.expiresAt),
]);

export type AdminSession=typeof adminSessions.$inferSelect;
export type NewAdminSession=typeof adminSessions.$inferInsert;
