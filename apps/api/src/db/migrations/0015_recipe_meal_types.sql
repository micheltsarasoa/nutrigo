ALTER TABLE `recipe` RENAME COLUMN "meal_type" TO "meal_types";--> statement-breakpoint
ALTER TABLE `recipe` ADD `is_veggie` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `recipe` ADD `last_cooked` text;--> statement-breakpoint
UPDATE `recipe` SET `meal_types` = json_array(`meal_types`);
