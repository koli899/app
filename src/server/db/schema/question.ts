import {sql} from 'drizzle-orm';
import {check,jsonb,pgEnum,pgTable,serial,text} from 'drizzle-orm/pg-core';



export const questionDifficulty=pgEnum('question_difficulty',['easy','medium','hard']);

/**
 * Quiz questions.
 * - `id` is the unique question number (serial integer), matching the integer
 *   question numbers stored in `user_question_stats` arrays.
 * - `question` is stored as JSONB `{ text: string }`.
 * - `correctAnswer` is the text of the right answer.
 * - `incorrectAnswers` holds the 3 wrong answers (exactly 3, enforced by a check).
 *   The UI builds the 4 options from correctAnswer + incorrectAnswers.
 * - `image` is an optional picture stored inline as a base64 data URI
 *   (`data:image/jpeg;base64,...`). Keeping it in the row means no separate
 *   file host or bucket is needed; the API hands the same string to the app,
 *   which drops it straight into an <img src>.
 * - `imageAlt` is the short description read out for the picture.
 */
export const questions=pgTable('questions',{
 id:serial('id').primaryKey(),
 question:jsonb('question').$type<{text:string}>().notNull(),
 correctAnswer:text('correct_answer').notNull(),
 incorrectAnswers:text('incorrect_answers').array().notNull().default([]),
 category:text('category'),
 difficulty:questionDifficulty('difficulty'),
 explanation:text('explanation'),
 hints:text('hints'),
 image:text('image'),
 imageAlt:text('image_alt')
},(t)=>[
 check('questions_incorrect_answers_count',sql`cardinality(${t.incorrectAnswers}) = 3`),
]);

export type Question=typeof questions.$inferSelect;
export type NewQuestion=typeof questions.$inferInsert;
