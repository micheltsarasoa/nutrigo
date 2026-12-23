DROP INDEX `ingredient_name_unique`;--> statement-breakpoint
ALTER TABLE `ingredient` ADD `portion_g` real;--> statement-breakpoint
ALTER TABLE `ingredient` ADD `archived_at` text;--> statement-breakpoint
CREATE UNIQUE INDEX `ingredient_name_unique` ON `ingredient` (`name`) WHERE "ingredient"."archived_at" is null;