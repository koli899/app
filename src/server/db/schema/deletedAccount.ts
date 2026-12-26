import {sql} from 'drizzle-orm';
import {integer,pgTable,timestamp,uniqueIndex,uuid,varchar} from 'drizzle-orm/pg-core';

/**
 * Churn log: one row per email that ever deleted its account.
 *
 * When a player deletes their account we wipe the `users` row (which cascades
 * to their stats, progress, badges and candles) but keep their username + email
 * here so we can see who left. The email is unique regardless of letter case:
 * if the same person signs up again and deletes again, we bump `deletionCount`
 * and refresh `lastDeletedAt` instead of adding a second row.
 */
export const deletedAccounts=pgTable('deleted_accounts',{
 id:uuid('id').primaryKey().defaultRandom(),
 username:varchar('username',{length:20}),
 email:varchar('email',{length:254}).notNull(),
 deletionCount:integer('deletion_count').notNull().default(1),
 firstDeletedAt:timestamp('first_deleted_at',{withTimezone:true}).notNull().defaultNow(),
 lastDeletedAt:timestamp('last_deleted_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 uniqueIndex('deleted_accounts_email_lower_unique').on(sql`lower(${t.email})`),
]);

export type DeletedAccount=typeof deletedAccounts.$inferSelect;
export type NewDeletedAccount=typeof deletedAccounts.$inferInsert;
