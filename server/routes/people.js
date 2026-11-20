//people: your own profile and account, other students' profiles, photos, blocking, and reporting
const express = require("express");
const bcrypt = require("bcrypt");
const router = express.Router();
const { db, onlyNumbers, requireLogin, cleanText, shortName } = require("../helpers");

//any :id or :userId in the addresses below has to be a number
router.param("id", onlyNumbers);
router.param("userId", onlyNumbers);

const CLASS_YEARS = ["Freshman", "Sophomore", "Junior", "Senior", "Grad student"];
const REPORT_REASONS = ["Harassment", "No-show", "Made me feel unsafe", "Fake profile", "Spam", "Something else"];
//every photo starts with this once the browser has shrunk it to a small jpeg
const PHOTO_PREFIX = "data:image/jpeg;base64,";

//counts for a profile: how many past pull ups they went on, and how many of those they checked in at
//(the check-in count is what makes "Showed up 4 of 5" possible)
async function pullUpStats(userId) {
    const [rows] = await db.query(
        `SELECT COUNT(*) AS went, COALESCE(SUM(m.arrival = 'here'), 0) AS checked_in
         FROM group_members m
         JOIN meet_groups g ON g.id = m.group_id
         LEFT JOIN events e ON e.id = g.event_id
         WHERE m.user_id = ? AND m.status = 'member'
           AND COALESCE(e.ends_at, g.starts_at + INTERVAL 3 HOUR) < NOW()`, [userId]);
    return { went: rows[0].went, checked_in: Number(rows[0].checked_in) };
}

//everything about your own account, for the profile page (never the password)
router.get("/me/profile", requireLogin, async (req, res) => {
    const [rows] = await db.query(
        `SELECT id, first_name, last_name, school_email, personal_email, phone_number, bio, major, class_year, photo_v, is_admin, created_at
         FROM users WHERE id = ?`, [req.user.id]);
    res.json({ profile: rows[0], stats: await pullUpStats(req.user.id) });
});

//save changes to your profile
router.put("/me/profile", requireLogin, async (req, res) => {
    const body = req.body || {};
    const firstName = cleanText(body.first_name, 100);
    const lastName = cleanText(body.last_name, 100);
    if (!firstName || !lastName)
        return res.status(400).json({ message: "Your first and last name can't be empty." });

    //a photo is required to be in a group, so it can't be taken down while they're in one that hasn't happened yet
    //(they can still swap it for a different picture)
    if (body.photo === null) {
        const [upcoming] = await db.query(
            `SELECT 1 FROM group_members m
             JOIN meet_groups g ON g.id = m.group_id
             LEFT JOIN events e ON e.id = g.event_id
             WHERE m.user_id = ? AND COALESCE(e.ends_at, g.starts_at + INTERVAL 3 HOUR) >= NOW() LIMIT 1`, [req.user.id]);
        if (upcoming.length > 0)
            return res.status(409).json({ message: "You're in a group that's coming up, and everyone in a group needs a photo. You can change yours instead of removing it." });
    }

    await db.query(
        "UPDATE users SET first_name = ?, last_name = ?, phone_number = ?, bio = ?, major = ?, class_year = ? WHERE id = ?",
        [firstName, lastName, cleanText(body.phone_number, 20), cleanText(body.bio, 280), cleanText(body.major, 100),
         CLASS_YEARS.includes(body.class_year) ? body.class_year : null, req.user.id]);

    //the photo is only touched when the form sends one:
    //a string is a new picture, null means "remove my picture", and leaving it out keeps the old one
    if (typeof body.photo === "string") {
        //the browser shrinks photos before sending, so a real one is far smaller than this limit
        if (!body.photo.startsWith(PHOTO_PREFIX) || body.photo.length > 250000)
            return res.status(400).json({ message: "That photo couldn't be used. Try a different one." });
        //photo_v + 1 changes the photo's address, which makes browsers fetch the new picture instead of a saved copy
        await db.query("UPDATE users SET photo = ?, photo_v = photo_v + 1 WHERE id = ?", [body.photo, req.user.id]);
    } else if (body.photo === null) {
        await db.query("UPDATE users SET photo = NULL, photo_v = 0 WHERE id = ?", [req.user.id]);
    }

    //the session remembers the name too, so keep it in step with the database
    req.session.user.first_name = firstName;
    req.session.user.last_name = lastName;
    res.json({ message: "Profile saved." });
});

//change your password (you have to know the current one)
router.put("/me/password", requireLogin, async (req, res) => {
    const { current_password, new_password } = req.body || {};
    if (!current_password || !new_password || new_password.length < 8)
        return res.status(400).json({ message: "Use a new password with at least 8 characters." });

    const [rows] = await db.query("SELECT password FROM users WHERE id = ?", [req.user.id]);
    if (!(await bcrypt.compare(current_password, rows[0].password)))
        return res.status(401).json({ message: "Your current password isn't right." });

    await db.query("UPDATE users SET password = ? WHERE id = ?", [await bcrypt.hash(new_password, 10), req.user.id]);
    res.json({ message: "Password changed." });
});

//delete your account for good (asks for the password so it can't happen by accident)
router.delete("/me", requireLogin, async (req, res) => {
    const [rows] = await db.query("SELECT password FROM users WHERE id = ?", [req.user.id]);
    if (!(await bcrypt.compare(String((req.body || {}).password || ""), rows[0].password)))
        return res.status(401).json({ message: "That password isn't right." });

    //every table points back at users with ON DELETE CASCADE, so this one DELETE
    //also removes their groups, memberships, messages, crews, and notifications
    await db.query("DELETE FROM users WHERE id = ?", [req.user.id]);
    req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.json({ message: "Your account was deleted." });
    });
});

//the people you've blocked (this route comes before "/people/:id" so "blocked" isn't read as an id)
router.get("/people/blocked", requireLogin, async (req, res) => {
    const [people] = await db.query(
        `SELECT u.id, ${shortName("u")} AS name, u.photo_v
         FROM blocks b JOIN users u ON u.id = b.blocked_id
         WHERE b.blocker_id = ? ORDER BY b.created_at DESC`, [req.user.id]);
    res.json({ people });
});

//another student's profile
router.get("/people/:id", requireLogin, async (req, res) => {
    const me = req.user.id;
    const userId = Number(req.params.id);

    const [rows] = await db.query(
        `SELECT u.id, ${shortName("u")} AS name, u.bio, u.major, u.class_year, u.photo_v,
            EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = u.id) AS blocked_by_me
         FROM users u
         WHERE u.id = ? AND u.is_banned = 0
           AND u.id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)`, [me, userId, me]);
    //if they blocked you, their profile looks like it doesn't exist
    if (rows.length === 0)
        return res.status(404).json({ message: "That profile doesn't exist." });

    //the public groups they're hosting that haven't happened yet
    const [groups] = await db.query(
        `SELECT g.id, COALESCE(e.title, g.title) AS title, COALESCE(e.starts_at, g.starts_at) AS starts_at, g.meet_spot,
            (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id AND m.status = 'member') AS member_count
         FROM meet_groups g LEFT JOIN events e ON e.id = g.event_id
         WHERE g.host_id = ? AND g.crew_id IS NULL AND COALESCE(e.ends_at, g.starts_at + INTERVAL 3 HOUR) >= NOW()
         ORDER BY starts_at LIMIT 5`, [userId]);

    res.json({ person: rows[0], stats: await pullUpStats(userId), groups, is_me: userId === me });
});

//someone's profile picture, sent as a real image so <img src="..."> can show it
router.get("/people/:id/photo", requireLogin, async (req, res) => {
    const [rows] = await db.query("SELECT photo FROM users WHERE id = ?", [Number(req.params.id)]);
    if (rows.length === 0 || !rows[0].photo)
        return res.status(404).end();

    //the photo is stored as base64 text; Buffer.from turns it back into the picture's actual bytes
    const bytes = Buffer.from(rows[0].photo.slice(PHOTO_PREFIX.length), "base64");
    res.set("Content-Type", "image/jpeg");
    //the browser may keep its copy for a day. A new photo gets a new ?v= number, so nobody sees a stale one.
    res.set("Cache-Control", "private, max-age=86400");
    res.send(bytes);
});

//block someone: you stop seeing each other's groups and profiles
router.post("/people/:id/block", requireLogin, async (req, res) => {
    const me = req.user.id;
    const userId = Number(req.params.id);
    if (userId === me)
        return res.status(400).json({ message: "You can't block yourself." });

    await db.query("INSERT IGNORE INTO blocks (blocker_id, blocked_id) VALUES (?, ?)", [me, userId]);
    //also pull each of you out of any group the other one hosts
    await db.query(
        `DELETE m FROM group_members m JOIN meet_groups g ON g.id = m.group_id
         WHERE (g.host_id = ? AND m.user_id = ?) OR (g.host_id = ? AND m.user_id = ?)`, [me, userId, userId, me]);
    res.status(201).json({ message: "Blocked." });
});

//unblock
router.delete("/people/:id/block", requireLogin, async (req, res) => {
    await db.query("DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?", [req.user.id, Number(req.params.id)]);
    res.json({ message: "Unblocked." });
});

//report someone to the admins
router.post("/reports", requireLogin, async (req, res) => {
    const body = req.body || {};
    const reportedId = Number(body.user_id);
    if (!REPORT_REASONS.includes(body.reason))
        return res.status(400).json({ message: "Pick a reason for the report." });
    if (reportedId === req.user.id)
        return res.status(400).json({ message: "You can't report yourself." });

    const [users] = await db.query("SELECT id FROM users WHERE id = ?", [reportedId]);
    if (users.length === 0)
        return res.status(404).json({ message: "That profile doesn't exist." });

    await db.query(
        "INSERT INTO reports (reporter_id, reported_user_id, group_id, reason, details) VALUES (?, ?, ?, ?, ?)",
        [req.user.id, reportedId, Number(body.group_id) || null, body.reason, cleanText(body.details, 500)]);
    res.status(201).json({ message: "Thanks. An admin will look at this." });
});

module.exports = router;
