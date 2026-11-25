-- Pull Up's database. Run this whole file once to make every table.
-- IF NOT EXISTS skips a table that's already there, so edits to this
-- file don't apply until that table is dropped and the file is run again.
-- (the tables are in this order because a table has to exist before another one can point at it)

-- Users table: one row per Pull Up account.
CREATE TABLE IF NOT EXISTS `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `first_name` varchar(100) NOT NULL,
  `last_name` varchar(100) NOT NULL,
  `personal_email` varchar(255) NOT NULL UNIQUE,  -- UNIQUE: one account per email
  `school_email` varchar(255) NOT NULL UNIQUE,    -- the GSU email that proves they're a student
  `phone_number` varchar(20),                     -- optional, so it can be NULL
  `password` varchar(255) NOT NULL,               -- stores the bcrypt hash, never the real password
  `bio` varchar(280),                             -- a short "about me" for the profile page
  `major` varchar(100),
  `class_year` varchar(20),                       -- Freshman, Sophomore, ... or Grad
  `photo` mediumtext,                             -- the profile picture as a small jpeg, saved as base64 text
  `photo_v` int NOT NULL DEFAULT 0,               -- goes up by one each time the photo changes (0 = no photo yet)
  `is_admin` tinyint(1) NOT NULL DEFAULT 0,       -- 1 lets this person open the admin page
  `is_banned` tinyint(1) NOT NULL DEFAULT 0,      -- 1 locks the account out
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- If your users table was made before the profile columns existed, run this once to add them:
-- ALTER TABLE users
--   ADD COLUMN bio varchar(280), ADD COLUMN major varchar(100), ADD COLUMN class_year varchar(20),
--   ADD COLUMN photo mediumtext, ADD COLUMN photo_v int NOT NULL DEFAULT 0,
--   ADD COLUMN is_admin tinyint(1) NOT NULL DEFAULT 0, ADD COLUMN is_banned tinyint(1) NOT NULL DEFAULT 0,
--   ADD COLUMN created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- To make yourself an admin, run this with your own email:
-- UPDATE users SET is_admin = 1 WHERE school_email = 'you@student.gsu.edu';

-- Events table: one row per PIN event, filled in by server/pinEvents.js from PIN's RSS feed.
-- The id is PIN's own event number (not AUTO_INCREMENT), so syncing the same event twice
-- updates its row instead of adding a copy.
CREATE TABLE IF NOT EXISTS `events` (
  `id` int NOT NULL,                  -- the number at the end of pin.gsu.edu/event/12904577
  `title` varchar(255) NOT NULL,
  `description` text,                 -- plain text, the html is stripped before saving
  `location` varchar(255),
  `image_url` varchar(500),
  `category` varchar(100),            -- PIN's theme, like Social or Arts
  `starts_at` datetime NOT NULL,
  `ends_at` datetime NOT NULL,
  `url` varchar(500) NOT NULL,        -- link back to the event's page on PIN
  `host` varchar(255),                -- the organization running it, like Spotlight Programs Board
  `campus` varchar(60),               -- Atlanta, Decatur, ... (NULL when PIN doesn't say)
  PRIMARY KEY (`id`),
  KEY `starts_at` (`starts_at`)       -- index, because the events list sorts by start time
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Who tapped "Interested" on which event. One row per person per event.
-- ON DELETE CASCADE: if the user (or the event) is deleted, their rows here go with them.
CREATE TABLE IF NOT EXISTS `event_interest` (
  `user_id` int NOT NULL,
  `event_id` int NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `event_id`),   -- the pair is the key, so nobody can be interested twice
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Crews: a saved friend group you can bring to any plan.
CREATE TABLE IF NOT EXISTS `crews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(60) NOT NULL,
  `owner_id` int NOT NULL,               -- the person who made the crew
  `join_code` char(6) NOT NULL UNIQUE,   -- friends type this code to join
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Who is in which crew. 'invited' means they were asked but haven't said yes yet.
CREATE TABLE IF NOT EXISTS `crew_members` (
  `crew_id` int NOT NULL,
  `user_id` int NOT NULL,
  `status` enum('invited', 'member') NOT NULL DEFAULT 'member',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`crew_id`, `user_id`),
  FOREIGN KEY (`crew_id`) REFERENCES `crews` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Groups: a set of students going to something together.
-- (the table is called meet_groups because GROUPS is a reserved word in MySQL)
-- A group is either for a PIN event (event_id is set) or for a custom plan
-- (event_id is NULL and the title, place, and starts_at columns describe the plan).
CREATE TABLE IF NOT EXISTS `meet_groups` (
  `id` int NOT NULL AUTO_INCREMENT,
  `host_id` int NOT NULL,                 -- the person who started the group
  `event_id` int,                         -- the PIN event, or NULL for a custom plan
  `title` varchar(120),                   -- custom plans only: what the plan is
  `place` varchar(255),                   -- custom plans only: where it happens
  `starts_at` datetime,                   -- custom plans only: when it happens
  `details` varchar(500),                 -- a note from the host
  `meet_spot` varchar(120) NOT NULL,      -- where on campus the group meets first
  `meet_at` datetime NOT NULL,            -- when they meet there
  `capacity` tinyint NOT NULL DEFAULT 6,  -- the most people the group can hold
  `approval` enum('open', 'request') NOT NULL DEFAULT 'request', -- open = anyone joins, request = the host approves
  `vibe` varchar(30),                     -- one word for the mood, like Chill
  `crew_id` int,                          -- if set, only that crew can see the group
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `event_id` (`event_id`),
  FOREIGN KEY (`host_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  -- SET NULL: deleting a crew doesn't delete its groups, they just become public
  FOREIGN KEY (`crew_id`) REFERENCES `crews` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Who is in which group. The host gets a row here too.
-- 'pending' is a join request the host hasn't answered yet.
CREATE TABLE IF NOT EXISTS `group_members` (
  `group_id` int NOT NULL,
  `user_id` int NOT NULL,
  `status` enum('pending', 'member') NOT NULL,
  `message` varchar(280),                 -- the note sent along with a join request
  `arrival` enum('none', 'omw', 'here') NOT NULL DEFAULT 'none', -- the check-in at the meeting spot
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`group_id`, `user_id`),
  FOREIGN KEY (`group_id`) REFERENCES `meet_groups` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The chat inside a group. Only members can read or post.
CREATE TABLE IF NOT EXISTS `group_messages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `group_id` int NOT NULL,
  `user_id` int NOT NULL,
  `body` varchar(500) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `group_id` (`group_id`),
  FOREIGN KEY (`group_id`) REFERENCES `meet_groups` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Notifications: one row per thing we want to tell someone (a join request, an approval, ...).
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,                 -- who it's for
  `body` varchar(255) NOT NULL,           -- the sentence shown in the list
  `link` varchar(255),                    -- the page to open when it's clicked
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_unread` (`user_id`, `is_read`), -- index, because the bell counts unread rows a lot
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Blocks: blocker_id doesn't want to see or hear from blocked_id.
CREATE TABLE IF NOT EXISTS `blocks` (
  `blocker_id` int NOT NULL,
  `blocked_id` int NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`blocker_id`, `blocked_id`),
  FOREIGN KEY (`blocker_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`blocked_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Reports: a student flagging a person (and maybe a group) for the admins to look at.
CREATE TABLE IF NOT EXISTS `reports` (
  `id` int NOT NULL AUTO_INCREMENT,
  `reporter_id` int NOT NULL,
  `reported_user_id` int NOT NULL,
  `group_id` int,                         -- the group it happened in, if there was one
  `reason` varchar(40) NOT NULL,
  `details` varchar(500),
  `status` enum('open', 'resolved') NOT NULL DEFAULT 'open',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`reported_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  -- SET NULL: the report stays on file even if the group is deleted later
  FOREIGN KEY (`group_id`) REFERENCES `meet_groups` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
