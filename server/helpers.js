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

//makes sure an id in the address is a real number, so /groups/abc answers "not found"
//instead of sending the letters to the database and crashing the query
//each routes file turns it on with router.param("id", onlyNumbers)
function onlyNumbers(req, res, next, value) {
    //the pattern means: digits and nothing else, from the first character to the last
    if (!/^\d+$/.test(value))
        return res.status(404).json({ message: "That page doesn't exist." });
    next();
}

//a piece of SQL that builds the name other students see: "Raphael O."
//(first name and last initial only, so nobody's full name is shown to strangers)
//alias is the short name of the users table in the query, like "u" or "h"
function shortName(alias) {
    return `CONCAT(${alias}.first_name, ' ', LEFT(${alias}.last_name, 1), '.')`;
}

module.exports = { db, onlyNumbers, requireLogin, shortName };
