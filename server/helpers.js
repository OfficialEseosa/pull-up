//small functions that more than one routes file needs

//.promise() gives the same connection a version of query() that works with await,
//so a route can run several queries in a row without nesting callbacks inside callbacks
//it returns [rows, fields], which is why the code says const [rows] = await db.query(...)
const db = require("./db").promise();

//goes in front of any route that needs a logged in user:  router.get("/groups", requireLogin, ...)
//it checks the session, then looks the user up so a ban takes effect right away
//if everything is fine it puts the user on req.user and calls next() to run the route
async function requireLogin(req, res, next) {
    if (!req.session.user)
        return res.status(401).json({ message: "Not logged in" });

    const [rows] = await db.query("SELECT is_admin, is_banned, photo_v FROM users WHERE id = ?", [req.session.user.id]);
    //no row means the account was deleted, is_banned means an admin locked it
    if (rows.length === 0 || rows[0].is_banned) {
        req.session.destroy(() => {});
        return res.status(401).json({ message: "Not logged in" });
    }

    req.user = {
        id: req.session.user.id,
        first_name: req.session.user.first_name,
        is_admin: rows[0].is_admin === 1,
        has_photo: rows[0].photo_v > 0, //photo_v is 0 until they add a profile photo
    };
    next();
}

//goes after requireLogin on the routes that put you in a group (starting one or joining one)
//everyone in a group has a photo, so the people meeting up can recognize each other
function requirePhoto(req, res, next) {
    if (!req.user.has_photo)
        return res.status(403).json({ message: "Add a profile photo first, so your group can recognize you at the meet up." });
    next();
}

//same idea, but the user also has to be an admin (always used after requireLogin)
function requireAdmin(req, res, next) {
    if (!req.user.is_admin)
        return res.status(403).json({ message: "Admins only." });
    next();
}

//saves one notification for one person
//body is the sentence they'll read, link is the page it opens (like "/groups/12")
async function notify(userId, body, link) {
    await db.query("INSERT INTO notifications (user_id, body, link) VALUES (?, ?, ?)", [userId, body.slice(0, 255), link || null]);
}

//the same notification for a list of people, skipping one person (usually whoever caused it)
async function notifyMany(userIds, exceptId, body, link) {
    for (const userId of userIds) {
        if (userId !== exceptId)
            await notify(userId, body, link);
    }
}

//makes sure an id in the address is a real number, so /groups/abc answers "not found"
//instead of sending the letters to the database and crashing the query
//each routes file turns it on with router.param("id", onlyNumbers)
function onlyNumbers(req, res, next, value) {
    //the pattern means: digits and nothing else, from the first character to the last
    if (!/^\d+$/.test(value))
        return res.status(404).json({ message: "That page doesn't exist." });
    next();
}

//cleans up text someone typed: trims the spaces, cuts it to the column's length,
//and turns an empty box into null so the database stores "nothing" instead of ""
function cleanText(value, maxLength) {
    const text = String(value ?? "").trim().slice(0, maxLength);
    return text === "" ? null : text;
}

//turns a date string from the browser into a Date, or null if it isn't a real date
function cleanDate(value) {
    const date = new Date(value);
    return value && !isNaN(date) ? date : null;
}

//a piece of SQL that builds the name other students see: "Raphael O."
//(first name and last initial only, so nobody's full name is shown to strangers)
//alias is the short name of the users table in the query, like "u" or "h"
function shortName(alias) {
    return `CONCAT(${alias}.first_name, ' ', LEFT(${alias}.last_name, 1), '.')`;
}

//true if either person has blocked the other
async function isBlockedBetween(userA, userB) {
    const [rows] = await db.query(
        "SELECT 1 FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1",
        [userA, userB, userB, userA]);
    return rows.length > 0;
}

module.exports = { db, onlyNumbers, requireLogin, requireAdmin, requirePhoto, notify, notifyMany, cleanText, cleanDate, shortName, isBlockedBetween };
