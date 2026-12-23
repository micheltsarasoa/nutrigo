CREATE TABLE `__new_meal_entry` (
	`id` integer PRIMARY KEY NOT NULL,
	`iso_week` text NOT NULL,
	`date` text NOT NULL,
	`slot` text NOT NULL,
	`recipe_id` integer,
	`ingredient_id` integer,
	`servings` real NOT NULL,
	`position` integer NOT NULL,
	`eaten_servings` real,
	`eaten_at` text,
	FOREIGN KEY (`iso_week`) REFERENCES `plan_week`(`iso_week`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipe`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredient`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "meal_servings_positive" CHECK("__new_meal_entry"."servings" > 0),
	CONSTRAINT "meal_one_food" CHECK(("__new_meal_entry"."recipe_id" is null) != ("__new_meal_entry"."ingredient_id" is null)),
	CONSTRAINT "meal_slot" CHECK("__new_meal_entry"."slot" in ('breakfast', 'lunch', 'snack', 'dinner'))
);
--> statement-breakpoint
INSERT INTO `__new_meal_entry`("id", "iso_week", "date", "slot", "recipe_id", "ingredient_id", "servings", "position", "eaten_servings", "eaten_at") SELECT "id", "iso_week", "date", "slot", "recipe_id", NULL, "servings", "position", "eaten_servings", "eaten_at" FROM `meal_entry`;--> statement-breakpoint
DROP TABLE `meal_entry`;--> statement-breakpoint
ALTER TABLE `__new_meal_entry` RENAME TO `meal_entry`;--> statement-breakpoint
ALTER TABLE `shopping_list` ADD `scope` text DEFAULT 'week' NOT NULL;
