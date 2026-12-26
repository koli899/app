import {relations,sql} from 'drizzle-orm';
import {boolean,check,date,index,integer,jsonb,pgTable,primaryKey,text,timestamp,uniqueIndex,uuid,varchar} from 'drizzle-orm/pg-core';
import {EMAIL_CTA_MAX,EMAIL_HEADLINE_MAX,EMAIL_MESSAGE_MAX,EMAIL_SUBJECT_MAX,EMAIL_URL_MAX} from '../../../utils/mail';
import type {EmailBlocks} from '../../../utils/mail';
import {users} from './user';

/**
 * Owner settings for the morning digest email. One row (key = 'daily') holds the
 * words, the send time and which stat blocks go out. The HTML layout itself is
 * fixed in `services/dailyEmail.service.ts`.
 */
export const dailyEmailSettings=pgTable('daily_email_settings',{
 key:varchar('key',{length:16}).primaryKey(),
 enabled:boolean('enabled').notNull().default(false),
 sendHour:integer('send_hour').notNull().default(8),
 sendMinute:integer('send_minute').notNull().default(0),
 subject:varchar('subject',{length:EMAIL_SUBJECT_MAX}).notNull(),
 headline:varchar('headline',{length:EMAIL_HEADLINE_MAX}).notNull(),
 message:varchar('message',{length:EMAIL_MESSAGE_MAX}).notNull().default(''),
 ctaLabel:varchar('cta_label',{length:EMAIL_CTA_MAX}).notNull(),
 appUrl:varchar('app_url',{length:EMAIL_URL_MAX}).notNull(),
 blocks:jsonb('blocks').$type<EmailBlocks>().notNull(),
 /** The last morning pass that finished (its date and how many mails it sent). */
 lastSentOn:date('last_sent_on'),
 lastSentAt:timestamp('last_sent_at',{withTimezone:true}),
 lastSentCount:integer('last_sent_count'),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 // Literals are inlined with sql.raw so the migration carries real numbers, not $1 placeholders.
 check('daily_email_settings_hour',sql`${t.sendHour} >= ${sql.raw('0')} and ${t.sendHour} <= ${sql.raw('23')}`),
 check('daily_email_settings_minute',sql`${t.sendMinute} >= ${sql.raw('0')} and ${t.sendMinute} <= ${sql.raw('59')}`),
]);

/**
 * One row per player per day: what the morning pass did for them.
 * The unique index makes the pass idempotent — a second run the same day skips
 * anybody already marked `sent`, while `failed` rows are retried.
 */
export const dailyEmailLog=pgTable('daily_email_log',{
 id:uuid('id').primaryKey().defaultRandom(),
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 sendDate:date('send_date').notNull(),
 status:varchar('status',{length:12}).notNull(),
 error:varchar('error',{length:300}),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 uniqueIndex('daily_email_log_user_date_unique').on(t.userId,t.sendDate),
 index('daily_email_log_date_idx').on(t.sendDate,t.status),
]);

export const dailyEmailLogRelations=relations(dailyEmailLog,({one})=>({
 user:one(users,{fields:[dailyEmailLog.userId],references:[users.id]}),
}));

/**
 * One-off broadcast: the owner writes a custom message and sends it to every
 * player straight away. Kept apart from the daily digest so a manual blast can
 * never touch the morning pass's per-day idempotency.
 */
export const mailBroadcasts=pgTable('mail_broadcasts',{
 id:uuid('id').primaryKey().defaultRandom(),
 subject:varchar('subject',{length:EMAIL_SUBJECT_MAX}).notNull(),
 headline:varchar('headline',{length:EMAIL_HEADLINE_MAX}).notNull(),
 message:varchar('message',{length:EMAIL_MESSAGE_MAX}).notNull().default(''),
 ctaLabel:varchar('cta_label',{length:EMAIL_CTA_MAX}).notNull(),
 appUrl:varchar('app_url',{length:EMAIL_URL_MAX}).notNull(),
 /** When set, the mail carries a card for today's daily challenge too. */
 includeTheme:boolean('include_theme').notNull().default(false),
 status:varchar('status',{length:12}).notNull().default('sending'),
 sentCount:integer('sent_count').notNull().default(0),
 failedCount:integer('failed_count').notNull().default(0),
 total:integer('total').notNull().default(0),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
 finishedAt:timestamp('finished_at',{withTimezone:true}),
});

/**
 * One row per player per broadcast. `status = 'sent'` is permanent (never mailed
 * twice); a `failed` row is retried when the owner runs the broadcast again.
 */
export const mailBroadcastLog=pgTable('mail_broadcast_log',{
 broadcastId:uuid('broadcast_id').notNull().references(()=>mailBroadcasts.id,{onDelete:'cascade'}),
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 status:varchar('status',{length:12}).notNull(),
 error:varchar('error',{length:300}),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 primaryKey({columns:[t.broadcastId,t.userId],name:'mail_broadcast_log_pk'}),
 index('mail_broadcast_log_status_idx').on(t.broadcastId,t.status),
]);

export const mailBroadcastLogRelations=relations(mailBroadcastLog,({one})=>({
 broadcast:one(mailBroadcasts,{fields:[mailBroadcastLog.broadcastId],references:[mailBroadcasts.id]}),
 user:one(users,{fields:[mailBroadcastLog.userId],references:[users.id]}),
}));

/**
 * The mail design: one shared HTML/CSS template with {{placeholders}}, edited
 * from the Vault. Used by both the daily digest and one-off broadcasts, so the
 * whole product keeps one look. A single row (key = 'default').
 */
export const emailTemplates=pgTable('email_templates',{
 key:varchar('key',{length:16}).primaryKey(),
 html:text('html').notNull(),
 css:text('css').notNull().default(''),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
});

export type DailyEmailSettingsRow=typeof dailyEmailSettings.$inferSelect;
export type NewDailyEmailSettings=typeof dailyEmailSettings.$inferInsert;
export type DailyEmailLogRow=typeof dailyEmailLog.$inferSelect;
export type MailBroadcastRow=typeof mailBroadcasts.$inferSelect;
export type NewMailBroadcast=typeof mailBroadcasts.$inferInsert;
export type MailBroadcastLogRow=typeof mailBroadcastLog.$inferSelect;
export type EmailTemplateRow=typeof emailTemplates.$inferSelect;
