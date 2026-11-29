//the admin page: reports from students, banning accounts, and a few site numbers
//every route here uses requireLogin and then requireAdmin, so only admins get through
const express = require("express");
const router = express.Router();
const { db, onlyNumbers, requireLogin, requireAdmin, notifyMany } = require("../helpers");

//any :id or :userId in the addresses below has to be a number
router.param("id", onlyNumbers);
router.param("userId", onlyNumbers);

//everything the admin page shows, in one request
router.get("/admin/overview", requireLogin, requireAdmin, async (req, res) => {
    //four small counts for the top of the page
    const [counts] = await db.query(
        `SELECT
            (SELECT COUNT(*) FROM users) AS users,
            (SELECT COUNT(*) FROM meet_groups) AS groups_made,
            (SELECT COUNT(*) FROM reports WHERE status = 'open') AS open_reports,
            (SELECT COUNT(*) FROM users WHERE is_banned = 1) AS banned`);

    //the users table is joined twice, once for who sent the report and once for who it's about
    const [reports] = await db.query(
        `SELECT r.id, r.reason, r.details, r.status, r.created_at, r.group_id,
            reporter.id AS reporter_id, CONCAT(reporter.first_name, ' ', reporter.last_name) AS reporter_name,
            reported.id AS reported_id, CONCAT(reported.first_name, ' ', reported.last_name) AS reported_name,
            reported.school_email AS reported_email, reported.is_banned AS reported_is_banned,
            (SELECT COUNT(*) FROM reports r2 WHERE r2.reported_user_id = reported.id) AS reports_against,
            COALESCE(e.title, g.title) AS group_title
         FROM reports r
         JOIN users reporter ON reporter.id = r.reporter_id
         JOIN users reported ON reported.id = r.reported_user_id
         LEFT JOIN meet_groups g ON g.id = r.group_id
         LEFT JOIN events e ON e.id = g.event_id
         ORDER BY (r.status = 'resolved'), r.created_at DESC
         LIMIT 100`);

    const [banned] = await db.query(
        "SELECT id, CONCAT(first_name, ' ', last_name) AS name, school_email FROM users WHERE is_banned = 1 ORDER BY first_name");

    res.json({ counts: counts[0], reports, banned });
});

//mark a report as handled, or open it back up: { status: "resolved" } or { status: "open" }
router.put("/admin/reports/:id", requireLogin, requireAdmin, async (req, res) => {
    const status = (req.body || {}).status === "resolved" ? "resolved" : "open";
    await db.query("UPDATE reports SET status = ? WHERE id = ?", [status, Number(req.params.id)]);
    res.json({ message: "Done." });
});

//ban or unban an account: { banned: true } or { banned: false }
router.put("/admin/users/:id/ban", requireLogin, requireAdmin, async (req, res) => {
    const userId = Number(req.params.id);
    const banned = (req.body || {}).banned === true;

    const [users] = await db.query("SELECT is_admin FROM users WHERE id = ?", [userId]);
    if (users.length === 0)
        return res.status(404).json({ message: "That account doesn't exist." });
    if (users[0].is_admin)
        return res.status(400).json({ message: "Admins can't be banned." });

    await db.query("UPDATE users SET is_banned = ? WHERE id = ?", [banned, userId]);

    if (banned) {
        //a banned host's groups shouldn't stay up, so cancel them and tell the people who were in them
        const [members] = await db.query(
            `SELECT DISTINCT m.user_id FROM group_members m JOIN meet_groups g ON g.id = m.group_id
             WHERE g.host_id = ? AND m.status = 'member'`, [userId]);
        await notifyMany(members.map((row) => row.user_id), userId, "A group you were in was cancelled by an admin.", "/groups");
        await db.query("DELETE FROM meet_groups WHERE host_id = ?", [userId]);
        //and take them out of everyone else's groups
        await db.query("DELETE FROM group_members WHERE user_id = ?", [userId]);
    }
    res.json({ message: banned ? "Account banned." : "Account unbanned." });
});

module.exports = router;
