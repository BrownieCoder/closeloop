import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type {
  ClosureHistoryEntry,
  Impact,
  LoopStatus,
  ReopenHistoryEntry,
} from '../lib/domain';

export const loops = sqliteTable(
  'loops',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    status: text('status').$type<LoopStatus>().notNull(),
    impact: text('impact').$type<Impact>(),
    note: text('note'),
    waitingFor: text('waiting_for'),
    decision: text('decision'),
    nextReviewDate: text('next_review_date'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    closedAt: text('closed_at'),
    reopenCount: integer('reopen_count').notNull().default(0),
    revision: integer('revision').notNull().default(0),
    reopenHistory: text('reopen_history', { mode: 'json' })
      .$type<ReopenHistoryEntry[]>()
      .notNull()
      .default([]),
    closureHistory: text('closure_history', { mode: 'json' })
      .$type<ClosureHistoryEntry[]>()
      .notNull()
      .default([]),
  },
  (table) => [
    index('idx_loops_updated_at').on(table.updatedAt),
    check(
      'loops_status_check',
      sql`${table.status} in ('inbox', 'now', 'later', 'waiting', 'closed')`,
    ),
    check(
      'loops_impact_check',
      sql`${table.impact} is null or ${table.impact} in ('high', 'medium', 'low')`,
    ),
  ],
);

export const appMeta = sqliteTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
