import {pgEnum,pgTable,serial,text} from 'drizzle-orm/pg-core';

/** The four answer keys; used to validate `correctAnswer`. */
export const answerOption=pgEnum('answer_option',['a','b','c','d']);

/**
 * Quiz questions.
 * `id` is the unique question number (serial integer), matching the integer
 * question numbers stored in `user_question_stats` arrays.
 */
export const questions=pgTable('questions',{
 id:serial('id').primaryKey(),
 question:text('question').notNull(),
 optionA:text('option_a').notNull(),
 optionB:text('option_b').notNull(),
 optionC:text('option_c').notNull(),
 optionD:text('option_d').notNull(),
 correctAnswer:answerOption('correct_answer').notNull(),
 description:text('description'),
});

export type Question=typeof questions.$inferSelect;
export type NewQuestion=typeof questions.$inferInsert;
