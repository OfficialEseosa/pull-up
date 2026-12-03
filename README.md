# Pull Up

Pull Up helps Georgia State students stop going to things alone.

There is always something happening on campus, but showing up by yourself is awkward, so a lot of people just don't go. Pull Up lets you find a small group of other students who want to go to the same thing, meet them at a spot on campus first, and walk in together.

Final project for CSC 4370 Web Programming at Georgia State University.

## How it works

1. **Find something to do.** The home page lists real campus events, pulled from PIN (Panther Involvement Network), Georgia State's events site. You can also make your own plan, like a ramen run after class.
2. **Join a group, or start one.** Each event can have groups of students going together. Join one that's forming, or start your own and pick where and when to meet.
3. **Wait for three.** A group is "on" once it has three people. That way nobody ends up one-on-one with a stranger.
4. **Meet up first.** Everyone meets at a public spot on campus, like Unity Plaza or the Student Center, before heading to the event.

## What you can do

- **Browse events** and filter them by campus, or mark one as "Interested".
- **Start a group** for an event, or post a plan of your own.
- **Join a group** right away, or ask the host to let you in.
- **Edit or cancel** a group you host, and approve or decline people who ask to join.
- **Chat with your group** and check in with "On my way" and "I'm here" when it's time to meet.
- **Add the plan to your calendar**, or copy a summary to send to a friend so someone knows where you'll be.
- **Make a crew** of people you already know, invite them with a code, and post plans only your crew can see.
- **Get notifications** when someone joins, asks to join, or changes a plan.
- **Set up a profile** with a photo, your major, and a short bio.

## Keeping it safe

- You need a Georgia State email to sign up.
- You need a profile photo before you can join or start a group, so people can recognize each other at the meet up.
- Other students only see your first name and last initial.
- You can block or report anyone, and an admin reviews reports and can suspend accounts.
- Every group page reminds people to meet in public and get there on their own.

## Course requirements

| Requirement | Where it is |
| --- | --- |
| Uses a database | MySQL stores the users, events, groups, crews, messages, and notifications |
| Styled with CSS and JavaScript | A React front end with its own stylesheet |
| At least 6 pages | Events, event details, groups, group details, new group, my plans, crews, notifications, profile, and more |
| Pages only for logged in users | Everything except the sign up and log in pages |
| Create, read, update, delete | Groups: start one, view it, edit it, and cancel it |
| Shows the user's name | In the top bar on every page |
| Stays logged in until the browser closes or you log out | The "Log out" link is in the top bar |

## Built with

- **Front end:** React, in the `client` folder
- **Back end:** Node.js and Express, in the `server` folder
- **Database:** MySQL

## Running it on your computer

You need Node.js and MySQL installed.

1. Set up the database and start the server by following [server/README.md](server/README.md).
2. Start the website by following [client/README.md](client/README.md).
3. Open http://localhost:5173 in your browser.

To fill the site with example students and groups, run `npm run seed` in the `server` folder.

## Made by

Raphael Omorose
