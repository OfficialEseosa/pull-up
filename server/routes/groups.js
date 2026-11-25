//everything about groups: listing them, starting one, joining, requests, check-in, and the group chat
const express = require("express");
const router = express.Router(); //a mini app that server.js plugs in with app.use()
const { db, onlyNumbers, requireLogin, requirePhoto, notify, notifyMany, cleanText, cleanDate, shortName } = require("../helpers");

//any :id or :userId in the addresses below has to be a number
router.param("id", onlyNumbers);
router.param("userId", onlyNumbers);

//the choices the forms offer, checked again here because anyone can skip the browser
const VIBES = ["Chill", "Hype", "First-timers", "Study break", "Here for the food", "Deep talks"];
const MIN_SIZE = 3;   //a group is "on" once it has this many people
const MAX_SIZE = 12;

//the columns every group list and group page needs
//COALESCE(a, b) means "use a, but if a is NULL use b": a PIN group takes its title, place,
//and time from the events table, a custom plan takes them from its own columns
//the two ? marks are both the logged in user's id
const GROUP_SELECT = `
    SELECT g.id, g.host_id, g.event_id, g.details, g.meet_spot, g.meet_at, g.capacity, g.approval, g.vibe, g.crew_id,
        COALESCE(e.title, g.title) AS title,
        COALESCE(e.location, g.place) AS place,
        COALESCE(e.starts_at, g.starts_at) AS starts_at,
        e.ends_at,
        ${shortName("h")} AS host_name, h.photo_v AS host_photo_v,
        c.name AS crew_name,
        (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id AND m.status = 'member') AS member_count,
        (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id AND m.status = 'pending') AS pending_count,
        (SELECT m.status FROM group_members m WHERE m.group_id = g.id AND m.user_id = ?) AS my_status,
        (g.host_id = ?) AS is_host
    FROM meet_groups g
    JOIN users h ON h.id = g.host_id
    LEFT JOIN events e ON e.id = g.event_id
    LEFT JOIN crews c ON c.id = g.crew_id`;

//a group is still "upcoming" until its event ends
//(custom plans have no end time, so they count as upcoming until 3 hours after they start)
const IS_UPCOMING = "COALESCE(e.ends_at, g.starts_at + INTERVAL 3 HOUR) >= NOW()";

//who is allowed to see a group in a list (three ? marks, all the logged in user's id):
//crew-only groups show only to that crew, and blocking hides people from each other
const IS_VISIBLE = `
    (g.crew_id IS NULL OR g.crew_id IN (SELECT crew_id FROM crew_members WHERE user_id = ? AND status = 'member'))
    AND g.host_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
    AND g.host_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)`;

//adds a members list to each group in the array, using one query for all of them
async function addMembers(groups) {
    if (groups.length === 0)
        return;
    const ids = groups.map((group) => group.id);
    //"IN (?)" with an array becomes IN (1, 2, 3)
    const [members] = await db.query(
        `SELECT m.group_id, m.arrival, u.id, ${shortName("u")} AS name, u.photo_v
         FROM group_members m JOIN users u ON u.id = m.user_id
         WHERE m.group_id IN (?) AND m.status = 'member'
         ORDER BY m.created_at`, [ids]);
    for (const group of groups) {
        group.members = members.filter((member) => member.group_id === group.id);
        //only the host needs to know how many requests are waiting
        if (!group.is_host)
            group.pending_count = 0;
    }
}

//loads one group the same way the lists do, or returns null if there's no such group
async function loadGroup(groupId, userId) {
    const [rows] = await db.query(`${GROUP_SELECT} WHERE g.id = ?`, [userId, userId, groupId]);
    return rows[0] || null;
}

//the ids of everyone who is a full member of a group
async function memberIds(groupId) {
    const [rows] = await db.query("SELECT user_id FROM group_members WHERE group_id = ? AND status = 'member'", [groupId]);
    return rows.map((row) => row.user_id);
}

//runs right after someone becomes a member
//the moment a group reaches 3 people it's officially happening, so tell everyone in it
async function celebrateIfOn(group) {
    const ids = await memberIds(group.id);
    if (ids.length === MIN_SIZE)
        await notifyMany(ids, null, `It's on. Your group for ${group.title} has ${MIN_SIZE} people now.`, `/groups/${group.id}`);
}

//reads and checks the fields the create and edit forms share
//returns { error: "message" } if something is wrong, or { values: {...} } if it's all good
function readGroupForm(body, startsAt, endsAt) {
    const meetSpot = cleanText(body.meet_spot, 120);
    const meetAt = cleanDate(body.meet_at);
    const capacity = Number(body.capacity);

    if (!meetSpot)
        return { error: "Pick a spot on campus to meet." };
    if (!meetAt)
        return { error: "Pick a time to meet." };
    //the group can't meet up after the thing they're going to is already over
    if (meetAt > (endsAt || startsAt))
        return { error: "The meet up time has to be before the plan is over." };
    if (!Number.isInteger(capacity) || capacity < MIN_SIZE || capacity > MAX_SIZE)
        return { error: `A group holds ${MIN_SIZE} to ${MAX_SIZE} people.` };

    return {
        values: {
            meet_spot: meetSpot,
            meet_at: meetAt,
            capacity,
            approval: body.approval === "open" ? "open" : "request",
            vibe: VIBES.includes(body.vibe) ? body.vibe : null,
            details: cleanText(body.details, 500),
        },
    };
}

//the list of groups
//  /groups            every upcoming group you're allowed to see
//  /groups?event=12   only the groups going to that PIN event
//  /groups?scope=mine the groups you host, joined, or asked to join (past ones too)
router.get("/groups", requireLogin, async (req, res) => {
    const me = req.user.id;
    let query;
    let params;

    if (req.query.scope === "mine") {
        query = `${GROUP_SELECT}
            JOIN group_members mine ON mine.group_id = g.id AND mine.user_id = ?
            ORDER BY COALESCE(e.starts_at, g.starts_at)`;
        params = [me, me, me];
    } else {
        query = `${GROUP_SELECT} WHERE ${IS_UPCOMING} AND ${IS_VISIBLE}`;
        params = [me, me, me, me, me];
        if (req.query.event) {
            query += " AND g.event_id = ?";
            params.push(Number(req.query.event) || 0); //"|| 0" turns a junk value into an id no event has
        }
        query += " ORDER BY COALESCE(e.starts_at, g.starts_at) LIMIT 100";
    }

    const [groups] = await db.query(query, params);
    await addMembers(groups);
    res.json({ groups });
});

//starts a new group, for a PIN event (event_id is sent) or a custom plan (title, place, starts_at are sent)
router.post("/groups", requireLogin, requirePhoto, async (req, res) => {
    const me = req.user.id;
    const body = req.body || {};
    let eventId = null;
    let title, place, startsAt, endsAt;

    if (body.event_id) {
        //a group for a PIN event: look the event up so we know its name and when it ends
        const [events] = await db.query("SELECT id, title, starts_at, ends_at FROM events WHERE id = ? AND ends_at >= NOW()", [Number(body.event_id)]);
        if (events.length === 0)
            return res.status(404).json({ message: "That event is over or doesn't exist." });
        eventId = events[0].id;
        title = events[0].title;
        startsAt = events[0].starts_at;
        endsAt = events[0].ends_at;

        //one group per event per person, otherwise someone could hold seats in several
        const [already] = await db.query(
            "SELECT 1 FROM group_members m JOIN meet_groups g ON g.id = m.group_id WHERE m.user_id = ? AND g.event_id = ? LIMIT 1", [me, eventId]);
        if (already.length > 0)
            return res.status(409).json({ message: "You're already in a group for this event." });
    } else {
        //a custom plan: the plan's own details come from the form
        title = cleanText(body.title, 120);
        place = cleanText(body.place, 255);
        startsAt = cleanDate(body.starts_at);
        if (!title)
            return res.status(400).json({ message: "Give your plan a name." });
        if (!place)
            return res.status(400).json({ message: "Say where the plan happens." });
        if (!startsAt || startsAt < new Date())
            return res.status(400).json({ message: "Pick a start time that's in the future." });
    }

    const form = readGroupForm(body, startsAt, endsAt);
    if (form.error)
        return res.status(400).json({ message: form.error });
    if (form.values.meet_at < new Date())
        return res.status(400).json({ message: "Pick a meet up time that's in the future." });

    //a crew-only group: make sure they're really in that crew
    let crewId = null;
    if (body.crew_id) {
        const [crews] = await db.query("SELECT crew_id FROM crew_members WHERE crew_id = ? AND user_id = ? AND status = 'member'", [Number(body.crew_id), me]);
        if (crews.length === 0)
            return res.status(403).json({ message: "You're not in that crew." });
        crewId = crews[0].crew_id;
    }

    const v = form.values;
    const [result] = await db.query(
        `INSERT INTO meet_groups (host_id, event_id, title, place, starts_at, details, meet_spot, meet_at, capacity, approval, vibe, crew_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        //for a PIN group the title, place, and time stay NULL here because they live in the events table
        [me, eventId, eventId ? null : title, eventId ? null : place, eventId ? null : startsAt,
         v.details, v.meet_spot, v.meet_at, v.capacity, v.approval, v.vibe, crewId]);
    const groupId = result.insertId; //the id MySQL gave the new row

    //the host is the group's first member
    await db.query("INSERT INTO group_members (group_id, user_id, status) VALUES (?, ?, 'member')", [groupId, me]);

    //let the crew know there's a new plan for them
    if (crewId) {
        const [crewMembers] = await db.query("SELECT user_id FROM crew_members WHERE crew_id = ? AND status = 'member'", [crewId]);
        await notifyMany(crewMembers.map((row) => row.user_id), me, `${req.user.first_name} started a group for ${title}. Your crew is invited.`, `/groups/${groupId}`);
    }

    res.status(201).json({ id: groupId });
});

//one group's page: the group, its members, and (for the host) the requests waiting
router.get("/groups/:id", requireLogin, async (req, res) => {
    const me = req.user.id;
    const [rows] = await db.query(`${GROUP_SELECT} WHERE g.id = ? AND (${IS_VISIBLE} OR g.host_id = ? OR ?)`,
        //the last ? lets an admin open any group, which they need for handling reports
        [me, me, Number(req.params.id), me, me, me, me, req.user.is_admin]);
    if (rows.length === 0)
        return res.status(404).json({ message: "That group doesn't exist anymore." });

    const group = rows[0];
    await addMembers([group]);

    //join requests, with the note each person wrote, are for the host's eyes only
    group.requests = [];
    if (group.is_host) {
        const [requests] = await db.query(
            `SELECT u.id, ${shortName("u")} AS name, u.photo_v, u.major, u.class_year, m.message
             FROM group_members m JOIN users u ON u.id = m.user_id
             WHERE m.group_id = ? AND m.status = 'pending' ORDER BY m.created_at`, [group.id]);
        group.requests = requests;
    }
    res.json({ group });
});

//the host edits the meeting details (and, for a custom plan, the plan itself)
router.put("/groups/:id", requireLogin, async (req, res) => {
    const group = await loadGroup(Number(req.params.id), req.user.id);
    if (!group)
        return res.status(404).json({ message: "That group doesn't exist anymore." });
    if (!group.is_host)
        return res.status(403).json({ message: "Only the host can edit the group." });

    const body = req.body || {};
    let title = null, place = null, startsAt = null;
    if (!group.event_id) {
        title = cleanText(body.title, 120);
        place = cleanText(body.place, 255);
        startsAt = cleanDate(body.starts_at);
        if (!title || !place || !startsAt)
            return res.status(400).json({ message: "A plan needs a name, a place, and a start time." });
    }

    const form = readGroupForm(body, startsAt || group.starts_at, group.ends_at);
    if (form.error)
        return res.status(400).json({ message: form.error });
    const v = form.values;
    if (v.capacity < group.member_count)
        return res.status(400).json({ message: `There are already ${group.member_count} people in the group, so it can't be smaller than that.` });

    await db.query(
        `UPDATE meet_groups SET title = ?, place = ?, starts_at = ?, details = ?, meet_spot = ?, meet_at = ?, capacity = ?, approval = ?, vibe = ?
         WHERE id = ?`,
        [title, place, startsAt, v.details, v.meet_spot, v.meet_at, v.capacity, v.approval, v.vibe, group.id]);

    //if where or when to meet changed, everyone in the group needs to hear about it
    const spotChanged = v.meet_spot !== group.meet_spot;
    const timeChanged = v.meet_at.getTime() !== new Date(group.meet_at).getTime();
    if (spotChanged || timeChanged)
        await notifyMany(await memberIds(group.id), req.user.id, `${req.user.first_name} changed where or when your group for ${title || group.title} meets.`, `/groups/${group.id}`);

    res.json({ message: "Saved." });
});

//the host cancels the group (an admin can remove one too)
router.delete("/groups/:id", requireLogin, async (req, res) => {
    const group = await loadGroup(Number(req.params.id), req.user.id);
    if (!group)
        return res.status(404).json({ message: "That group doesn't exist anymore." });
    if (!group.is_host && !req.user.is_admin)
        return res.status(403).json({ message: "Only the host can cancel the group." });

    //tell the members before the rows are gone
    await notifyMany(await memberIds(group.id), req.user.id, `The group for ${group.title} was cancelled.`, group.event_id ? `/events/${group.event_id}` : "/groups");
    //the members, requests, and chat messages are deleted along with it (ON DELETE CASCADE in schema.sql)
    await db.query("DELETE FROM meet_groups WHERE id = ?", [group.id]);
    res.json({ message: "The group was cancelled." });
});

//join a group, or ask to join if the host approves people
router.post("/groups/:id/join", requireLogin, requirePhoto, async (req, res) => {
    const me = req.user.id;
    const [rows] = await db.query(`${GROUP_SELECT} WHERE g.id = ? AND ${IS_UPCOMING} AND ${IS_VISIBLE}`, [me, me, Number(req.params.id), me, me, me]);
    if (rows.length === 0)
        return res.status(404).json({ message: "That group is over or doesn't exist anymore." });

    const group = rows[0];
    if (group.my_status)
        return res.status(409).json({ message: group.my_status === "member" ? "You're already in this group." : "You already asked to join." });
    if (group.member_count >= group.capacity)
        return res.status(409).json({ message: "This group is full." });
    if (group.event_id) {
        const [already] = await db.query(
            "SELECT 1 FROM group_members m JOIN meet_groups g ON g.id = m.group_id WHERE m.user_id = ? AND g.event_id = ? LIMIT 1", [me, group.event_id]);
        if (already.length > 0)
            return res.status(409).json({ message: "You're already in (or waiting on) another group for this event." });
    }

    if (group.approval === "open") {
        await db.query("INSERT INTO group_members (group_id, user_id, status) VALUES (?, ?, 'member')", [group.id, me]);
        await notify(group.host_id, `${req.user.first_name} joined your group for ${group.title}.`, `/groups/${group.id}`);
        await celebrateIfOn(group);
        return res.status(201).json({ status: "member" });
    }

    const message = cleanText((req.body || {}).message, 280);
    await db.query("INSERT INTO group_members (group_id, user_id, status, message) VALUES (?, ?, 'pending', ?)", [group.id, me, message]);
    await notify(group.host_id, `${req.user.first_name} asked to join your group for ${group.title}.`, `/groups/${group.id}`);
    res.status(201).json({ status: "pending" });
});

//leave a group, or take back a join request
router.delete("/groups/:id/join", requireLogin, async (req, res) => {
    const group = await loadGroup(Number(req.params.id), req.user.id);
    if (!group || !group.my_status)
        return res.status(404).json({ message: "You're not in that group." });
    if (group.is_host)
        return res.status(400).json({ message: "You're the host. Cancel the group instead of leaving it." });

    await db.query("DELETE FROM group_members WHERE group_id = ? AND user_id = ?", [group.id, req.user.id]);
    //only bother the host if an actual member dropped out, not for a withdrawn request
    if (group.my_status === "member")
        await notify(group.host_id, `${req.user.first_name} can't make it to ${group.title} anymore. Their spot is open.`, `/groups/${group.id}`);
    res.json({ message: "Done." });
});

//the host answers a join request: { action: "approve" } or { action: "decline" }
router.put("/groups/:id/requests/:userId", requireLogin, async (req, res) => {
    const group = await loadGroup(Number(req.params.id), req.user.id);
    const userId = Number(req.params.userId);
    if (!group || !group.is_host)
        return res.status(403).json({ message: "Only the host can answer requests." });

    const [pending] = await db.query("SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ? AND status = 'pending'", [group.id, userId]);
    if (pending.length === 0)
        return res.status(404).json({ message: "That request isn't waiting anymore." });

    if ((req.body || {}).action === "approve") {
        if (group.member_count >= group.capacity)
            return res.status(409).json({ message: "The group is full. Make it bigger first." });
        await db.query("UPDATE group_members SET status = 'member' WHERE group_id = ? AND user_id = ?", [group.id, userId]);
        await notify(userId, `You're in. ${req.user.first_name} approved your request for ${group.title}.`, `/groups/${group.id}`);
        await celebrateIfOn(group);
    } else {
        await db.query("DELETE FROM group_members WHERE group_id = ? AND user_id = ?", [group.id, userId]);
        await notify(userId, `Your request for ${group.title} wasn't approved this time. There are other groups to try.`, group.event_id ? `/events/${group.event_id}` : "/groups");
    }
    res.json({ message: "Done." });
});

//the host removes someone from the group
router.delete("/groups/:id/members/:userId", requireLogin, async (req, res) => {
    const group = await loadGroup(Number(req.params.id), req.user.id);
    const userId = Number(req.params.userId);
    if (!group || !group.is_host)
        return res.status(403).json({ message: "Only the host can remove people." });
    if (userId === req.user.id)
        return res.status(400).json({ message: "You can't remove yourself. Cancel the group instead." });

    const [result] = await db.query("DELETE FROM group_members WHERE group_id = ? AND user_id = ?", [group.id, userId]);
    //affectedRows is how many rows the DELETE actually removed
    if (result.affectedRows > 0)
        await notify(userId, `You were removed from the group for ${group.title}.`, "/groups");
    res.json({ message: "Done." });
});

//the check-in at the meeting spot: { arrival: "omw" }, { arrival: "here" }, or { arrival: "none" }
router.put("/groups/:id/arrival", requireLogin, async (req, res) => {
    const arrival = (req.body || {}).arrival;
    if (!["none", "omw", "here"].includes(arrival))
        return res.status(400).json({ message: "That's not a check-in status." });

    const [result] = await db.query(
        "UPDATE group_members SET arrival = ? WHERE group_id = ? AND user_id = ? AND status = 'member'",
        [arrival, Number(req.params.id), req.user.id]);
    if (result.affectedRows === 0)
        return res.status(403).json({ message: "Only members can check in." });
    res.json({ message: "Done." });
});

//true if this person is a full member of the group (the chat is members only)
async function isMember(groupId, userId) {
    const [rows] = await db.query("SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ? AND status = 'member'", [groupId, userId]);
    return rows.length > 0;
}

//the group chat. /groups/5/messages?after=40 returns only messages newer than message 40,
//so the page can keep asking "anything new?" without downloading the whole chat each time
router.get("/groups/:id/messages", requireLogin, async (req, res) => {
    const groupId = Number(req.params.id);
    if (!(await isMember(groupId, req.user.id)))
        return res.status(403).json({ message: "The chat is for members." });

    const [messages] = await db.query(
        `SELECT msg.id, msg.body, msg.created_at, u.id AS user_id, u.first_name, u.photo_v
         FROM group_messages msg JOIN users u ON u.id = msg.user_id
         WHERE msg.group_id = ? AND msg.id > ? ORDER BY msg.id LIMIT 200`,
        [groupId, Number(req.query.after) || 0]);
    res.json({ messages });
});

//post a message to the group chat
router.post("/groups/:id/messages", requireLogin, async (req, res) => {
    const groupId = Number(req.params.id);
    const body = cleanText((req.body || {}).body, 500);
    if (!body)
        return res.status(400).json({ message: "Type a message first." });
    if (!(await isMember(groupId, req.user.id)))
        return res.status(403).json({ message: "The chat is for members." });

    await db.query("INSERT INTO group_messages (group_id, user_id, body) VALUES (?, ?, ?)", [groupId, req.user.id, body]);

    //tell the other members there's something new, but only once:
    //NOT EXISTS skips anyone who still has an unread "new messages" notification for this group,
    //so a busy chat doesn't bury people in notifications
    const link = `/groups/${groupId}`;
    await db.query(
        `INSERT INTO notifications (user_id, body, link)
         SELECT m.user_id, 'New messages in your group chat.', ?
         FROM group_members m
         WHERE m.group_id = ? AND m.status = 'member' AND m.user_id <> ?
           AND NOT EXISTS (SELECT 1 FROM notifications n
                           WHERE n.user_id = m.user_id AND n.link = ? AND n.is_read = 0 AND n.body LIKE 'New messages%')`,
        [link, groupId, req.user.id, link]);

    res.status(201).json({ message: "Sent." });
});

module.exports = router;
