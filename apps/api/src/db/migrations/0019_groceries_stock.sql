ALTER TABLE `settings` ADD `subtracts_stock` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `shopping_item` ADD `put_away_at` text;--> statement-breakpoint
ALTER TABLE `shopping_list` ADD `needs` text;--> statement-breakpoint
ALTER TABLE `shopping_list` ADD `in_full` text DEFAULT '[]' NOT NULL;