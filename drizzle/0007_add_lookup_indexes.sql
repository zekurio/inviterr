CREATE INDEX `invite_usages_invite_id_idx` ON `invite_usages` (`invite_id`);--> statement-breakpoint
CREATE INDEX `invite_usages_user_id_idx` ON `invite_usages` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);