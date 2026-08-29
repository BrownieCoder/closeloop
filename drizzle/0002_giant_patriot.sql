PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_loops` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`status` text NOT NULL,
	`impact` text,
	`note` text,
	`waiting_for` text,
	`decision` text,
	`next_review_date` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`closed_at` text,
	`reopen_count` integer DEFAULT 0 NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`reopen_history` text DEFAULT '[]' NOT NULL,
	`closure_history` text DEFAULT '[]' NOT NULL,
	CONSTRAINT "loops_status_check" CHECK("status" in ('inbox', 'now', 'later', 'waiting', 'closed')),
	CONSTRAINT "loops_impact_check" CHECK("impact" is null or "impact" in ('high', 'medium', 'low'))
);
--> statement-breakpoint
INSERT INTO `__new_loops`("id", "title", "status", "impact", "note", "waiting_for", "decision", "next_review_date", "created_at", "updated_at", "closed_at", "reopen_count", "revision", "reopen_history", "closure_history") SELECT "id", "title", "status", "impact", "note", "waiting_for", "decision", "next_review_date", "created_at", "updated_at", "closed_at", "reopen_count", 0, "reopen_history", "closure_history" FROM `loops`;--> statement-breakpoint
DROP TABLE `loops`;--> statement-breakpoint
ALTER TABLE `__new_loops` RENAME TO `loops`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `idx_loops_updated_at` ON `loops` (`updated_at`);
