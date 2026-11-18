//the PIN events: the list for the home page, one event's page, and the "Interested" button
const express = require("express");
const router = express.Router();
const { db, onlyNumbers, requireLogin, shortName } = require("../helpers");

//any :id or :userId in the addresses below has to be a number
router.param("id", onlyNumbers);
router.param("userId", onlyNumbers);

//the columns both routes send. The three subqueries at the end count things per event:
//how many public groups are going, how many people tapped Interested, and whether you did
//(the one ? is the logged in user's id)
const EVENT_SELECT = `
    SELECT ev.id, ev.title, ev.description, ev.location, ev.image_url, ev.category, ev.host, ev.campus,
        ev.starts_at, ev.ends_at, ev.url,
        (SELECT COUNT(*) FROM meet_groups g WHERE g.event_id = ev.id AND g.crew_id IS NULL) AS group_count,
        (SELECT COUNT(*) FROM event_interest i WHERE i.event_id = ev.id) AS interested_count,
        EXISTS (SELECT 1 FROM event_interest i WHERE i.event_id = ev.id AND i.user_id = ?) AS interested
    FROM events ev`;

//the list of upcoming PIN events for the home page, soonest first
//Pull Up is for GSU students only, so requireLogin keeps everyone else out
router.get("/events", requireLogin, async (req, res) => {
    //ends_at >= NOW() keeps events that are still going on and drops the ones that are over
    //some PIN "events" run for months (art exhibits, study hours) and would always sit on top,
    //so the first ORDER BY part is 0 for normal events and 1 for ones that started over a day ago,
    //which pushes the long-running ones to the bottom; after that it's soonest first
    const [events] = await db.query(
        `${EVENT_SELECT}
         WHERE ev.ends_at >= NOW()
         ORDER BY (ev.starts_at < NOW() - INTERVAL 1 DAY), ev.starts_at
         LIMIT 200`, [req.user.id]);
    res.json({ events });
});

//one event, plus a few of the people who are interested in it
router.get("/events/:id", requireLogin, async (req, res) => {
    const me = req.user.id;
    const [events] = await db.query(`${EVENT_SELECT} WHERE ev.id = ?`, [me, Number(req.params.id)]);
    if (events.length === 0)
        return res.status(404).json({ message: "That event isn't on PIN anymore." });

    //up to 8 interested people to show as faces, leaving out anyone blocked in either direction
    const [people] = await db.query(
        `SELECT u.id, ${shortName("u")} AS name, u.photo_v
         FROM event_interest i JOIN users u ON u.id = i.user_id
         WHERE i.event_id = ? AND u.id <> ?
           AND u.id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
           AND u.id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)
         ORDER BY i.created_at DESC LIMIT 8`, [events[0].id, me, me, me]);

    res.json({ event: events[0], interested_people: people });
});

//tap "Interested" on an event
router.post("/events/:id/interest", requireLogin, async (req, res) => {
    //INSERT IGNORE: if the row is already there (a double tap), do nothing instead of failing
    await db.query("INSERT IGNORE INTO event_interest (user_id, event_id) VALUES (?, ?)", [req.user.id, Number(req.params.id)]);
    res.status(201).json({ interested: true });
});

//take the "Interested" back
router.delete("/events/:id/interest", requireLogin, async (req, res) => {
    await db.query("DELETE FROM event_interest WHERE user_id = ? AND event_id = ?", [req.user.id, Number(req.params.id)]);
    res.json({ interested: false });
});

module.exports = router;
