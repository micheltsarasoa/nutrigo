ALTER TABLE `shopping_item` ADD `client_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `shopping_item_list_client` ON `shopping_item` (`list_id`,`client_id`);