# Pull Up server

Express + MySQL back end.

## First time setup

1. Make a MySQL database called `pullup`, then run `db/schema.sql` in it to create the tables.
2. Make a `.env` file in this folder with `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`, and `SESSION_SECRET`.
3. Install and start:

```bash
npm install
npm start
```

Runs at http://localhost:3000. On start it copies the upcoming events from PIN's feed into the `events` table.

## Demo data

```bash
npm run seed      # adds six demo students with groups, a crew, and a chat
npm run unseed    # removes them again
```

Their emails start with `demo.` and the password they share is at the top of `db/seed.js`.

## Making an admin

Run this in MySQL with your own email, then log in again:

```sql
UPDATE users SET is_admin = 1 WHERE school_email = 'you@student.gsu.edu';
```

## Where things are

- `server.js` sign up, log in, log out, and the session
- `routes/` everything else, one file per topic (events, groups, crews, notifications, people, admin)
- `helpers.js` small functions the routes share
- `pinEvents.js` the PIN feed sync
- `pages.js` the look of the two server-made pages (profile and log out)
- `db/schema.sql` every table
- `db/seed.js` the demo data, and `db/demoPhotos.js` the demo students' pictures
