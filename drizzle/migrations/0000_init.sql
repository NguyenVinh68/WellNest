CREATE TABLE `habit_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`habitId` int NOT NULL,
	`date` char(10) NOT NULL,
	`count` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `habit_logs_id` PRIMARY KEY(`id`),
	CONSTRAINT `habit_logs_habit_date_uq` UNIQUE(`habitId`,`date`)
);
--> statement-breakpoint
CREATE TABLE `habits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(80) NOT NULL,
	`icon` varchar(24) NOT NULL DEFAULT 'sun',
	`color` varchar(7) NOT NULL DEFAULT '#257de0',
	`unit` varchar(24) NOT NULL DEFAULT '',
	`target` int NOT NULL DEFAULT 1,
	`step` int NOT NULL DEFAULT 1,
	`days` char(7) NOT NULL DEFAULT '1111111',
	`sortOrder` int NOT NULL DEFAULT 0,
	`archivedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `habits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `journal_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` char(10) NOT NULL,
	`kind` enum('note','checkin') NOT NULL DEFAULT 'note',
	`title` varchar(180) NOT NULL DEFAULT '',
	`body` text NOT NULL,
	`mood` varchar(16),
	`energy` tinyint,
	`stress` tinyint,
	`tags` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `journal_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reflections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`rangeStart` char(10) NOT NULL,
	`rangeEnd` char(10) NOT NULL,
	`source` enum('ai','local') NOT NULL,
	`content` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reflections_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `shares` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` char(64) NOT NULL,
	`label` varchar(100) NOT NULL,
	`snapshot` mediumtext NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`revokedAt` timestamp,
	`viewCount` int NOT NULL DEFAULT 0,
	`lastViewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `shares_id` PRIMARY KEY(`id`),
	CONSTRAINT `shares_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `sleep_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` char(10) NOT NULL,
	`bedtime` char(5) NOT NULL,
	`wakeTime` char(5) NOT NULL,
	`durationMin` int NOT NULL,
	`quality` tinyint NOT NULL,
	`note` varchar(500) NOT NULL DEFAULT '',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sleep_logs_id` PRIMARY KEY(`id`),
	CONSTRAINT `sleep_user_date_uq` UNIQUE(`userId`,`date`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(255) NOT NULL,
	`passwordHash` varchar(255) NOT NULL,
	`displayName` varchar(80) NOT NULL,
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`tokenVersion` int NOT NULL DEFAULT 0,
	`settings` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `habit_logs` ADD CONSTRAINT `habit_logs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `habit_logs` ADD CONSTRAINT `habit_logs_habitId_habits_id_fk` FOREIGN KEY (`habitId`) REFERENCES `habits`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `habits` ADD CONSTRAINT `habits_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD CONSTRAINT `journal_entries_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reflections` ADD CONSTRAINT `reflections_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shares` ADD CONSTRAINT `shares_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sleep_logs` ADD CONSTRAINT `sleep_logs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `habit_logs_user_date_idx` ON `habit_logs` (`userId`,`date`);--> statement-breakpoint
CREATE INDEX `habits_user_idx` ON `habits` (`userId`);--> statement-breakpoint
CREATE INDEX `journal_user_date_idx` ON `journal_entries` (`userId`,`date`);--> statement-breakpoint
CREATE INDEX `reflections_user_created_idx` ON `reflections` (`userId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `shares_user_idx` ON `shares` (`userId`);