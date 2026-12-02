CREATE TABLE `target_version` (
	`id` integer PRIMARY KEY NOT NULL,
	`saved_at` text NOT NULL,
	`kcal` real NOT NULL,
	`carbs_g` real,
	`protein_g` real,
	`fat_g` real
);

--> statement-breakpoint
INSERT INTO target_version (saved_at, kcal, carbs_g, protein_g, fat_g) SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), kcal, carbs_g, protein_g, fat_g FROM targets;
