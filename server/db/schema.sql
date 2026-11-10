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
