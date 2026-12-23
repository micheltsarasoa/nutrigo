ALTER TABLE `ingredient` ADD `second_name` text;--> statement-breakpoint
ALTER TABLE `shopping_item` ADD `plan_quantity` real;--> statement-breakpoint
ALTER TABLE `shopping_item` ADD `note` text;--> statement-breakpoint
ALTER TABLE `shopping_item` ADD `removed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `shopping_list` ADD `plan` text;--> statement-breakpoint
UPDATE `shopping_item` SET `plan_quantity` = `quantity` WHERE `ingredient_id` IS NOT NULL;
