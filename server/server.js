require("dotenv").config(); //loads environment variables from .env file
const bcrypt = require("bcrypt"); //hashes passwords so we never store the real ones
const cors = require("cors"); //lets the React app (a different port) call this server
const session = require("express-session"); //remembers who's logged in between requests

const express = require("express"); //imports the express module
const app = express(); //creates the express application object
//parses incoming JSON requests
//(the limit is raised from the default 100kb because a profile photo rides along inside the JSON)
app.use(express.json({ limit: "300kb" }));

//where the React app lives, used for cors and for links back to the log in page
//(CLIENT_ORIGIN can override it, e.g. when the front end runs on another port)
const CLIENT_URL = process.env.CLIENT_ORIGIN || "http://localhost:5173";
//credentials: true lets the browser send the session cookie along with requests from React
app.use(cors({ origin: CLIENT_URL, credentials: true }));

//sessions: the user's info stays here on the server, the browser only holds a cookie with the session id
//(these live in memory, so restarting the server logs everyone out - fine for now)
app.use(session({
    secret: process.env.SESSION_SECRET, //signs the cookie so nobody can fake one, kept in .env
    resave: false,                      //don't save the session again if nothing changed
    saveUninitialized: false,           //don't make a session until someone actually logs in
    cookie: {
        //no maxAge on purpose: without one the browser drops the cookie when it closes,
        //so you stay logged in until you close the browser or press Log out
        httpOnly: true,               //page scripts can't read the cookie
        secure: false                   //would be true once the site runs on https
    }
}));

//names come from what people typed, so clean them up before putting them in html
//otherwise someone could sign up with a "name" that's actually a script tag
function escapeHtml(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

const { startPinSync } = require("./pinEvents"); //our own file that fetches PIN's events feed
const { page, messagePage } = require("./pages"); //our own file that gives server pages the Pull Up look

//the MySQL connection, set up in db.js so the files in routes/ can share it
const conn = require("./db");
const { requireLogin } = require("./helpers"); //checks that a request comes from a logged in user

//opens the connection and logs whether it worked
conn.connect(function(err)
{
    if(err)
        console.log("Couldnt connect to MySQL",err);
    else {
        console.log("Database connection established");
        //once the database is ready, start copying PIN's events into the events table
        startPinSync(conn);
    }

});

//creates a new account from the sign up form
app.post("/register", async (req, res) => {
    //req.body is undefined if nothing was sent at all, the || {} keeps that from crashing
    const { first_name, last_name, personal_email, school_email, password } = req.body || {};
    //an empty phone box comes through as "", but the column should be NULL when there's no number
    const phone_number = (req.body || {}).phone_number || null;

    //the browser checks these too, but anyone can skip the browser, so check again here
    if (!first_name || !last_name || !personal_email || !school_email || !password)
        return res.status(400).json({ message: "Please fill in every required field." });
    //the form has a Show button instead of a second "confirm password" box, so length is the only password rule
    if (password.length < 8)
        return res.status(400).json({ message: "Use a password with at least 8 characters." });
    if (!school_email.toLowerCase().endsWith("@student.gsu.edu"))
        return res.status(400).json({ message: "Use your GSU student email (ends in @student.gsu.edu)." });

    //10 rounds is the usual setting: slow enough to stop guessing, fast enough for one sign up
    //(the async version so the server isn't frozen while it hashes)
    const hashedPassword = await bcrypt.hash(password, 10);

    //the ?s get filled in safely by mysql2, which is what stops SQL injection
    const query = "INSERT INTO users (first_name, last_name, personal_email, school_email, phone_number, password) VALUES (?, ?, ?, ?, ?, ?)";
    conn.query(query, [first_name, last_name, personal_email, school_email, phone_number, hashedPassword], (err) => {
        if (err) {
            //both email columns are UNIQUE, so a repeat email lands here
            if (err.code === "ER_DUP_ENTRY")
                return res.status(409).json({ message: "That email is already registered." });
            //log the real error for us, but don't show database details to the user
            console.log("Register failed:", err);
            return res.status(500).json({ message: "Something went wrong. Please try again." });
        }
        res.status(201).json({ message: "You have successfully registered!" });
    });
});

//checks a username (school email) and password against the users table
app.post("/login", (req, res) => {
    //req.body is undefined if nothing was sent at all, the || {} keeps that from crashing
    const { username, password } = req.body || {};
    //one message for every failure, so nobody can tell whether an email has an account
    const badLogin = { message: "The login credentials were incorrect." };

    if (!username || !password)
        return res.status(400).json(badLogin);

    const query = "SELECT id, first_name, last_name, school_email, password, is_banned FROM users WHERE school_email = ?";
    conn.query(query, [username], async (err, rows) => {
        if (err) {
            console.log("Login failed:", err);
            return res.status(500).json({ message: "Something went wrong. Please try again." });
        }
        //no account with that email
        if (rows.length === 0)
            return res.status(401).json(badLogin);

        const user = rows[0];
        //bcrypt hashes what they typed the same way and compares it to the stored hash
        const matches = await bcrypt.compare(password, user.password);
        if (!matches)
            return res.status(401).json(badLogin);
        //the password was right, but an admin locked this account
        if (user.is_banned)
            return res.status(403).json({ message: "This account has been suspended." });

        //save who they are in the session (never the password hash)
        //from here on every request with their cookie comes with req.session.user filled in
        req.session.user = {
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
            username: user.school_email,
        };
        res.json({ message: "You have logged in successfully", user: req.session.user });
    });
});

//the React home page asks this who's logged in
//requireLogin (from helpers.js) answers 401 by itself when nobody is logged in
app.get("/me", requireLogin, (req, res) => {
    //photo_v says whether they have a profile picture, is_admin decides if the Admin link shows
    conn.query("SELECT photo_v FROM users WHERE id = ?", [req.user.id], (err, rows) => {
        if (err) {
            console.log("Loading the user failed:", err);
            return res.status(500).json({ message: "Something went wrong. Please try again." });
        }
        res.json({ user: { ...req.session.user, photo_v: rows[0].photo_v, is_admin: req.user.is_admin } });
    });
});

//the rest of the site's routes live in the routes folder, one file per topic
//app.use() plugs each file's routes into the app
app.use(require("./routes/events"));        //PIN events and the Interested button
app.use(require("./routes/groups"));        //groups, join requests, check-in, group chat
app.use(require("./routes/crews"));         //crews
app.use(require("./routes/notifications")); //the bell
app.use(require("./routes/people"));        //profiles, photos, blocking, reporting
app.use(require("./routes/admin"));         //the admin page

//profile page, straight from the server like the class examples
//it reads the username out of the session, so it only works after logging in
app.get("/profile", (req, res) => {
    if (!req.session.user)
        return res.send(messagePage("Profile", "You're not logged in.", "Log in to see your profile.", `${CLIENT_URL}/login`, "Log in"));

    const { first_name, last_name, username } = req.session.user;
    //"Raphael Omorose" becomes "RO" for the round badge, same as the home page
    const initials = (first_name.charAt(0) + last_name.charAt(0)).toUpperCase();

    //page() adds the fonts and styles around this html (see pages.js)
    res.send(page("Profile", `
    <header class="topbar">
        <div class="topbar-inner">
            <a class="wordmark" href="${CLIENT_URL}/home">Pull Up<span class="dot">.</span></a>
            <a class="button button-quiet" href="/logout">Log out</a>
        </div>
    </header>
    <main class="main">
        <h1>Your profile<span class="dot">.</span></h1>
        <div class="card">
            <div class="profile-head">
                <span class="avatar" aria-hidden="true">${escapeHtml(initials)}</span>
                <div>
                    <p class="profile-name">Hi ${escapeHtml(first_name)} ${escapeHtml(last_name)}!</p>
                    <p class="muted">Georgia State student</p>
                </div>
            </div>
            <dl class="details">
                <div>
                    <dt>Username</dt>
                    <dd>${escapeHtml(username)}</dd>
                </div>
            </dl>
            <div class="actions">
                <a class="button button-primary" href="${CLIENT_URL}/home">Back to events</a>
                <a class="button button-quiet" href="${CLIENT_URL}/profile">Edit profile</a>
            </div>
        </div>
    </main>`));
});

//clicking a log out link lands here: wipe the session and say goodbye
app.get("/logout", (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.log("Logout failed:", err);
            return res.send(messagePage("Log out", "That didn't work.", "Something went wrong logging you out. Please try again.", "/logout", "Try again"));
        }
        //the session is gone on our end, this tells the browser to drop its cookie too
        res.clearCookie("connect.sid");
        res.send(messagePage("Logged out", "You're logged out.", "See you at the next one.", `${CLIENT_URL}/login`, "Log in again"));
    });
});

//the safety net: if any route above throws an error (a query failing, say), Express sends it here
//a function with these four parameters is how Express knows it's the error handler
//it has to come after every route so it can catch errors from all of them
app.use((err, req, res, next) => {
    //log the real error for us, but don't show database details to the user
    console.log("Request failed:", req.method, req.path, err);
    res.status(500).json({ message: "Something went wrong. Please try again." });
});

//PORT can be set when testing a second copy; normally it's 3000
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
