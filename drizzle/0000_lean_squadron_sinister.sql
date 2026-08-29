CREATE TABLE `app_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `loops` (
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
	`reopen_history` text DEFAULT '[]' NOT NULL,
	`closure_history` text DEFAULT '[]' NOT NULL
);
