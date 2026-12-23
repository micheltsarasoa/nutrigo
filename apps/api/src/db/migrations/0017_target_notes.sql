PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_target_version` (
	`id` integer PRIMARY KEY NOT NULL,
	`saved_at` text NOT NULL,
	`kcal` real,
	`carbs_g` real,
	`protein_g` real,
	`fat_g` real,
	`note` text
);
--> statement-breakpoint
INSERT INTO `__new_target_version`("id", "saved_at", "kcal", "carbs_g", "protein_g", "fat_g", "note") SELECT "id", "saved_at", "kcal", "carbs_g", "protein_g", "fat_g", NULL FROM `target_version`;--> statement-breakpoint
DROP TABLE `target_version`;--> statement-breakpoint
ALTER TABLE `__new_target_version` RENAME TO `target_version`;--> statement-breakpoint
PRAGMA foreign_keys=ON;