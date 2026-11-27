//notifications: the list behind the bell, the unread count, and marking or clearing them
//(the notifications themselves are created by notify() in helpers.js whenever something happens)
const express = require("express");
const router = express.Router();
const { db, onlyNumbers, requireLogin } = require("../helpers");

//any :id or :userId in the addresses below has to be a number
router.param("id", onlyNumbers);
router.param("userId", onlyNumbers);

//your 50 most recent notifications, newest first
router.get("/notifications", requireLogin, async (req, res) => {
    const [notifications] = await db.query(
        "SELECT id, body, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50", [req.user.id]);
    res.json({ notifications });
});

//just the number for the bell. The top bar asks for this every half minute, so it's kept tiny.
router.get("/notifications/count", requireLogin, async (req, res) => {
    const [rows] = await db.query("SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0", [req.user.id]);
    res.json({ unread: rows[0].unread });
});

//mark every notification as read (opening the notifications page does this)
router.put("/notifications/read", requireLogin, async (req, res) => {
    await db.query("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", [req.user.id]);
    res.json({ message: "Done." });
});

//clear the whole list
router.delete("/notifications", requireLogin, async (req, res) => {
    await db.query("DELETE FROM notifications WHERE user_id = ?", [req.user.id]);
    res.json({ message: "Cleared." });
});

//delete one notification
//user_id = ? is in the WHERE so nobody can delete someone else's by guessing an id
router.delete("/notifications/:id", requireLogin, async (req, res) => {
    await db.query("DELETE FROM notifications WHERE id = ? AND user_id = ?", [Number(req.params.id), req.user.id]);
    res.json({ message: "Done." });
});

module.exports = router;
