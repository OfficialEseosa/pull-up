//fills the site with demo students, groups, crews, and chat so there's something to look at
//run it from the server folder:
//    node --env-file=.env db/seed.js           adds the demo data (safe to run again, it starts over each time)
//    node --env-file=.env db/seed.js --clear   removes the demo data and nothing else
//every demo account's email starts with "demo." which is how --clear finds them
const bcrypt = require("bcrypt");
const db = require("../db").promise();
//six drawn profile pictures, one per demo student (everyone in a group needs a photo)
const DEMO_PHOTOS = require("./demoPhotos");

//all the demo students share this password, so you can log in as any of them
const DEMO_PASSWORD = "pullup-demo-2026";

//[first name, last name, major, year, bio]
const STUDENTS = [
    ["Maya", "Okafor", "Computer Science", "Junior", "Transfer student, still figuring out where everything is. Will always say yes to boba."],
    ["Jordan", "Reyes", "Film and Media", "Sophomore", "I go to every free movie night on campus. Looking for people to argue about endings with."],
    ["Priya", "Nair", "Biology", "Senior", "Pre-med and tired. Trying to actually do things before I graduate."],
    ["Devon", "Carter", "Finance", "Freshman", "New to Atlanta. Into pickup basketball, sneakers, and finding good wings."],
    ["Amara", "Diallo", "Psychology", "Junior", "Commuter, so I never know what's happening on campus. Fixing that."],
    ["Leo", "Tran", "Graphic Design", "Grad student", "Back for my master's. I make posters and bad puns."],
];

//minutes turned into milliseconds, to keep the date math below readable
const MINUTES = 60 * 1000;

async function clear() {
    //deleting the users removes their groups, crews, messages, and notifications too (ON DELETE CASCADE)
    const [result] = await db.query("DELETE FROM users WHERE school_email LIKE 'demo.%@student.gsu.edu'");
    console.log(`Removed ${result.affectedRows} demo students and everything they made.`);
}

//makes one group and its members. members is a list of [userId, status, message]
async function addGroup(group, hostId, members) {
    const [result] = await db.query("INSERT INTO meet_groups SET ?", [{ ...group, host_id: hostId }]);
    await db.query("INSERT INTO group_members (group_id, user_id, status) VALUES (?, ?, 'member')", [result.insertId, hostId]);
    for (const [userId, status, message] of members)
        await db.query("INSERT INTO group_members (group_id, user_id, status, message) VALUES (?, ?, ?, ?)", [result.insertId, userId, status, message || null]);
    return result.insertId;
}

async function seed() {
    await clear(); //start from a clean slate so running this twice doesn't double everything

    //one hash for all of them, since they share a password
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const ids = [];
    //entries() hands back each student along with their position (0, 1, 2...), which picks their photo
    for (const [index, [first, last, major, year, bio]] of STUDENTS.entries()) {
        const email = `demo.${first.toLowerCase()}@student.gsu.edu`;
        const [result] = await db.query(
            //photo_v = 1 marks the photo as their first one, the same as after a real upload
            "INSERT INTO users (first_name, last_name, personal_email, school_email, password, major, class_year, bio, photo, photo_v) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)",
            [first, last, `demo.${first.toLowerCase()}@example.com`, email, hash, major, year, bio, DEMO_PHOTOS[index]]);
        ids.push(result.insertId);
    }
    const [maya, jordan, priya, devon, amara, leo] = ids;

    //the next few Atlanta campus events that haven't started yet, to hang the demo groups on
    const [events] = await db.query(
        //(events with a picture first, because they make the demo look better)
        "SELECT id, title, starts_at FROM events WHERE starts_at > NOW() + INTERVAL 3 HOUR AND campus = 'Atlanta' ORDER BY (image_url IS NULL), starts_at LIMIT 5");
    if (events.length < 5) {
        console.log("There aren't 5 upcoming Atlanta events in the events table yet. Start the server once so it syncs PIN, then run this again.");
        return;
    }
    //the time a group meets: so many minutes before its event starts
    const before = (event, minutes) => new Date(new Date(event.starts_at).getTime() - minutes * MINUTES);

    //a group that's on (3 people), with a request waiting
    const first = await addGroup(
        { event_id: events[0].id, meet_spot: "Unity Plaza", meet_at: before(events[0], 30), capacity: 5, approval: "request", vibe: "First-timers", details: "Never been to one of these. Figured it's less awkward with a few people." },
        maya, [[jordan, "member"], [priya, "member"], [devon, "pending", "Hey, I'm new here too. Can I tag along?"]]);
    //a group that needs one more
    await addGroup(
        { event_id: events[1].id, meet_spot: "Student Center East lobby", meet_at: before(events[1], 20), capacity: 6, approval: "open", vibe: "Chill", details: "Open to anyone. We'll grab seats together." },
        jordan, [[amara, "member"]]);
    //a second group on the first event, so the event page shows a choice
    await addGroup(
        { event_id: events[0].id, meet_spot: "Hurt Park", meet_at: before(events[0], 45), capacity: 4, approval: "open", vibe: "Hype", details: null },
        leo, [[amara, "member"]]);
    //a brand new group with only its host
    await addGroup(
        { event_id: events[2].id, meet_spot: "Library North entrance", meet_at: before(events[2], 15), capacity: 4, approval: "request", vibe: "Study break", details: "Taking a break from the library for this." },
        priya, []);
    //a full group
    await addGroup(
        { event_id: events[3].id, meet_spot: "Panther Quad", meet_at: before(events[3], 30), capacity: 3, approval: "open", vibe: "Here for the food", details: null },
        devon, [[leo, "member"], [maya, "member"]]);

    //two plans students made up themselves (no PIN event), a few days out
    const inDays = (days, hour) => {
        const date = new Date();
        date.setDate(date.getDate() + days);
        date.setHours(hour, 0, 0, 0);
        return date;
    };
    await addGroup(
        { title: "Ramen run after class", place: "Jinya Ramen Bar, Midtown", starts_at: inDays(2, 19), meet_spot: "Student Center West entrance", meet_at: new Date(inDays(2, 19).getTime() - 30 * MINUTES), capacity: 6, approval: "open", vibe: "Here for the food", details: "Taking MARTA up together. Bring your Breeze card." },
        amara, [[priya, "member"], [jordan, "member"], [leo, "member"]]);
    await addGroup(
        { title: "Pickup basketball", place: "Recreation Center courts", starts_at: inDays(3, 17), meet_spot: "Recreation Center lobby", meet_at: new Date(inDays(3, 17).getTime() - 10 * MINUTES), capacity: 10, approval: "open", vibe: "Hype", details: "All skill levels. We just need enough for 5 on 5." },
        devon, [[jordan, "member"]]);

    //a little chat in the first group
    const messages = [
        [maya, "Hey! So glad this filled up."],
        [jordan, "Same. I'll be the one in the blue hoodie by the steps."],
        [priya, "Running from lab but I'll be there on time."],
        [maya, "Perfect. See you both at Unity Plaza."],
    ];
    for (const [userId, body] of messages)
        await db.query("INSERT INTO group_messages (group_id, user_id, body) VALUES (?, ?, ?)", [first, userId, body]);

    //a crew
    const [crew] = await db.query("INSERT INTO crews (name, owner_id, join_code) VALUES ('Thursday night people', ?, 'DEMO42')", [maya]);
    for (const userId of [maya, jordan, priya])
        await db.query("INSERT INTO crew_members (crew_id, user_id, status) VALUES (?, ?, 'member')", [crew.insertId, userId]);

    //some "Interested" taps so the event cards show counts
    for (const [userId, event] of [[maya, events[4]], [leo, events[4]], [amara, events[4]], [devon, events[2]], [jordan, events[3]]])
        await db.query("INSERT IGNORE INTO event_interest (user_id, event_id) VALUES (?, ?)", [userId, event.id]);

    //what Maya would see on her bell
    await db.query("INSERT INTO notifications (user_id, body, link) VALUES (?, ?, ?)", [maya, "Devon asked to join your group for " + events[0].title + ".", `/groups/${first}`]);
    await db.query("INSERT INTO notifications (user_id, body, link) VALUES (?, ?, ?)", [maya, "It's on. Your group for " + events[0].title + " has 3 people now.", `/groups/${first}`]);

    console.log(`Added ${STUDENTS.length} demo students, 7 groups, 1 crew, and a chat.`);
    console.log("Log in as any of them, for example demo.maya@student.gsu.edu, with the password in DEMO_PASSWORD at the top of this file.");
}

//process.argv holds the words typed after "node", so this checks for --clear
const job = process.argv.includes("--clear") ? clear() : seed();
job.catch((err) => console.log("Seeding failed:", err.message))
    .finally(() => db.end()); //close the connection so the script can exit
