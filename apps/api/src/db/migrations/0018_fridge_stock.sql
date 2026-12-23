CREATE TABLE `stock` (
	`ingredient_id` integer NOT NULL,
	`place` text NOT NULL,
	`grams` real NOT NULL,
	`use_by` text,
	PRIMARY KEY(`ingredient_id`, `place`),
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredient`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "stock_grams_positive" CHECK("stock"."grams" > 0),
	CONSTRAINT "stock_place" CHECK(place in ('fridge', 'freezer', 'pantry'))
);
--> statement-breakpoint
CREATE TABLE `stock_use` (
	`meal_entry_id` integer NOT NULL,
	`ingredient_id` integer NOT NULL,
	`place` text NOT NULL,
	`grams` real NOT NULL,
	`use_by` text,
	PRIMARY KEY(`meal_entry_id`, `ingredient_id`, `place`),
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredient`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "stock_use_grams_positive" CHECK("stock_use"."grams" > 0),
	CONSTRAINT "stock_use_place" CHECK(place in ('fridge', 'freezer', 'pantry'))
);
