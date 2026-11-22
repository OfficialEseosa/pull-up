//crews: saved friend groups. Make one, invite people, join with a code, leave, delete.
const express = require("express");
const router = express.Router();
const { db, onlyNumbers, requireLogin, notify, cleanText, shortName, isBlockedBetween } = require("../helpers");

//any :id or :userId in the addresses below has to be a number
router.param("id", onlyNumbers);
router.param("userId", onlyNumbers);

//makes a 6 character join code like "K7PXQ2"
//the letters and numbers that look alike (0 and O, 1 and I) are left out so codes are easy to read out loud
function makeJoinCode() {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++)
        code += letters[Math.floor(Math.random() * letters.length)];
    return code;
}

//the logged in user's row in a crew ('member', 'invited'), or null if they have none
async function myCrewStatus(crewId, userId) {
    const [rows] = await db.query("SELECT status FROM crew_members WHERE crew_id = ? AND user_id = ?", [crewId, userId]);
    return rows.length > 0 ? rows[0].status : null;
}

//your crews, plus any invites waiting for an answer
router.get("/crews", requireLogin, async (req, res) => {
    const [rows] = await db.query(
        `SELECT c.id, c.name, c.owner_id, mine.status, ${shortName("o")} AS owner_name,
            (SELECT COUNT(*) FROM crew_members cm WHERE cm.crew_id = c.id AND cm.status = 'member') AS member_count
         FROM crews c
         JOIN crew_members mine ON mine.crew_id = c.id AND mine.user_id = ?
         JOIN users o ON o.id = c.owner_id
         ORDER BY c.name`, [req.user.id]);

    //a few faces for each crew card
    const crews = rows.filter((row) => row.status === "member");
    if (crews.length > 0) {
        const [members] = await db.query(
            `SELECT cm.crew_id, u.id, ${shortName("u")} AS name, u.photo_v
             FROM crew_members cm JOIN users u ON u.id = cm.user_id
             WHERE cm.crew_id IN (?) AND cm.status = 'member' ORDER BY cm.created_at`, [crews.map((crew) => crew.id)]);
        for (const crew of crews)
            crew.members = members.filter((member) => member.crew_id === crew.id);
    }

    res.json({ crews, invites: rows.filter((row) => row.status === "invited") });
});

//"regulars": people you've been in a group with before, most often first
//the crews page offers them as one-tap invites, since those are the people you'd want in a crew
router.get("/crews/regulars", requireLogin, async (req, res) => {
    const me = req.user.id;
    const [people] = await db.query(
        `SELECT u.id, ${shortName("u")} AS name, u.photo_v, COUNT(*) AS times
         FROM group_members mine
         JOIN group_members theirs ON theirs.group_id = mine.group_id AND theirs.user_id <> mine.user_id AND theirs.status = 'member'
         JOIN users u ON u.id = theirs.user_id
         WHERE mine.user_id = ? AND mine.status = 'member'
           AND u.id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
           AND u.id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)
         GROUP BY u.id ORDER BY times DESC LIMIT 12`, [me, me, me]);
    res.json({ people });
});

//make a new crew
router.post("/crews", requireLogin, async (req, res) => {
    const name = cleanText((req.body || {}).name, 60);
    if (!name)
        return res.status(400).json({ message: "Give your crew a name." });

    const [result] = await db.query("INSERT INTO crews (name, owner_id, join_code) VALUES (?, ?, ?)", [name, req.user.id, makeJoinCode()]);
    //whoever makes the crew is its first member
    await db.query("INSERT INTO crew_members (crew_id, user_id, status) VALUES (?, ?, 'member')", [result.insertId, req.user.id]);
    res.status(201).json({ id: result.insertId });
});

//join a crew by typing its code
//(this route has to come before "/crews/:id", or Express would read the word "join" as an id)
router.post("/crews/join", requireLogin, async (req, res) => {
    const code = String((req.body || {}).code || "").trim().toUpperCase();
    const [crews] = await db.query("SELECT id, name, owner_id FROM crews WHERE join_code = ?", [code]);
    if (crews.length === 0)
        return res.status(404).json({ message: "No crew has that code. Check it and try again." });

    const crew = crews[0];
    const status = await myCrewStatus(crew.id, req.user.id);
    if (status === "member")
        return res.status(409).json({ message: `You're already in ${crew.name}.` });
    if (await isBlockedBetween(req.user.id, crew.owner_id))
        return res.status(404).json({ message: "No crew has that code. Check it and try again." });

    //an invite that was waiting just becomes a membership, otherwise add a new row
    if (status === "invited")
        await db.query("UPDATE crew_members SET status = 'member' WHERE crew_id = ? AND user_id = ?", [crew.id, req.user.id]);
    else
        await db.query("INSERT INTO crew_members (crew_id, user_id, status) VALUES (?, ?, 'member')", [crew.id, req.user.id]);
    await notify(crew.owner_id, `${req.user.first_name} joined your crew ${crew.name}.`, `/crews/${crew.id}`);
    res.status(201).json({ id: crew.id });
});

//one crew's page: its members and the plans it has coming up
router.get("/crews/:id", requireLogin, async (req, res) => {
    const crewId = Number(req.params.id);
    const status = await myCrewStatus(crewId, req.user.id);
    if (!status)
        return res.status(404).json({ message: "You're not in that crew." });

    const [crews] = await db.query("SELECT id, name, owner_id, join_code FROM crews WHERE id = ?", [crewId]);
    const crew = crews[0];
    crew.is_owner = crew.owner_id === req.user.id;
    crew.my_status = status;
    //the join code is for members to share, someone who's only invited doesn't get it yet
    if (status !== "member")
        crew.join_code = null;

    const [members] = await db.query(
        `SELECT u.id, ${shortName("u")} AS name, u.photo_v, cm.status
         FROM crew_members cm JOIN users u ON u.id = cm.user_id
         WHERE cm.crew_id = ? ORDER BY cm.status DESC, cm.created_at`, [crewId]);

    //the crew-only groups that haven't happened yet
    const [groups] = await db.query(
        `SELECT g.id, COALESCE(e.title, g.title) AS title, COALESCE(e.starts_at, g.starts_at) AS starts_at, g.meet_spot,
            (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id AND m.status = 'member') AS member_count
         FROM meet_groups g LEFT JOIN events e ON e.id = g.event_id
         WHERE g.crew_id = ? AND COALESCE(e.ends_at, g.starts_at + INTERVAL 3 HOUR) >= NOW()
         ORDER BY starts_at`, [crewId]);

    res.json({ crew, members, groups });
});

//the owner renames the crew
router.put("/crews/:id", requireLogin, async (req, res) => {
    const name = cleanText((req.body || {}).name, 60);
    if (!name)
        return res.status(400).json({ message: "Give your crew a name." });
    //owner_id = ? in the WHERE means the update only happens if the person asking owns the crew
    const [result] = await db.query("UPDATE crews SET name = ? WHERE id = ? AND owner_id = ?", [name, Number(req.params.id), req.user.id]);
    if (result.affectedRows === 0)
        return res.status(403).json({ message: "Only the owner can rename the crew." });
    res.json({ message: "Saved." });
});

//the owner deletes the crew (its groups stay, they just stop being crew-only)
router.delete("/crews/:id", requireLogin, async (req, res) => {
    const [result] = await db.query("DELETE FROM crews WHERE id = ? AND owner_id = ?", [Number(req.params.id), req.user.id]);
    if (result.affectedRows === 0)
        return res.status(403).json({ message: "Only the owner can delete the crew." });
    res.json({ message: "The crew was deleted." });
});

//a member invites someone, by their school email or by their user id (the "regulars" buttons send an id)
router.post("/crews/:id/invite", requireLogin, async (req, res) => {
    const crewId = Number(req.params.id);
    if ((await myCrewStatus(crewId, req.user.id)) !== "member")
        return res.status(403).json({ message: "Only members can invite people." });

    const body = req.body || {};
    const [users] = body.user_id
        ? await db.query("SELECT id FROM users WHERE id = ? AND is_banned = 0", [Number(body.user_id)])
        : await db.query("SELECT id FROM users WHERE school_email = ? AND is_banned = 0", [String(body.school_email || "").trim()]);
    //a blocked person gets the same answer as a wrong email, so nobody can tell they were blocked
    if (users.length === 0 || await isBlockedBetween(req.user.id, users[0].id))
        return res.status(404).json({ message: "No Pull Up account uses that email." });

    const invitedId = users[0].id;
    if (await myCrewStatus(crewId, invitedId))
        return res.status(409).json({ message: "They're already in the crew or already invited." });

    const [crews] = await db.query("SELECT name FROM crews WHERE id = ?", [crewId]);
    await db.query("INSERT INTO crew_members (crew_id, user_id, status) VALUES (?, ?, 'invited')", [crewId, invitedId]);
    await notify(invitedId, `${req.user.first_name} invited you to the crew ${crews[0].name}.`, "/crews");
    res.status(201).json({ message: "Invite sent." });
});

//answer your own invite: { action: "accept" } or { action: "decline" }
router.put("/crews/:id/invite", requireLogin, async (req, res) => {
    const crewId = Number(req.params.id);
    if ((await myCrewStatus(crewId, req.user.id)) !== "invited")
        return res.status(404).json({ message: "That invite isn't waiting anymore." });

    if ((req.body || {}).action === "accept") {
        await db.query("UPDATE crew_members SET status = 'member' WHERE crew_id = ? AND user_id = ?", [crewId, req.user.id]);
        const [crews] = await db.query("SELECT name, owner_id FROM crews WHERE id = ?", [crewId]);
        await notify(crews[0].owner_id, `${req.user.first_name} joined your crew ${crews[0].name}.`, `/crews/${crewId}`);
    } else {
        await db.query("DELETE FROM crew_members WHERE crew_id = ? AND user_id = ?", [crewId, req.user.id]);
    }
    res.json({ message: "Done." });
});

//leave a crew (userId is your own id), or the owner removes someone
router.delete("/crews/:id/members/:userId", requireLogin, async (req, res) => {
    const crewId = Number(req.params.id);
    const userId = Number(req.params.userId);
    const [crews] = await db.query("SELECT owner_id FROM crews WHERE id = ?", [crewId]);
    if (crews.length === 0)
        return res.status(404).json({ message: "That crew doesn't exist anymore." });

    const isOwner = crews[0].owner_id === req.user.id;
    if (userId === crews[0].owner_id)
        return res.status(400).json({ message: "The owner can't leave. Delete the crew instead." });
    //you can always remove yourself, but removing someone else takes the owner
    if (userId !== req.user.id && !isOwner)
        return res.status(403).json({ message: "Only the owner can remove people." });

    await db.query("DELETE FROM crew_members WHERE crew_id = ? AND user_id = ?", [crewId, userId]);
    res.json({ message: "Done." });
});

module.exports = router;
