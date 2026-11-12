//pulls GSU's public events from PIN's official RSS feed and saves them in the events table
//(the feed is the source PIN publishes for other programs to read, so nothing is scraped)
const { XMLParser } = require("fast-xml-parser"); //turns the feed's XML into JavaScript objects
const he = require("he"); //turns html codes like &amp; and &nbsp; back into normal characters

const FEED_URL = "https://pin.gsu.edu/events.rss";
//the feed's own <ttl> asks readers to wait 300 minutes between visits, so refresh every 6 hours
const SYNC_EVERY_MS = 1000 * 60 * 60 * 6;

const parser = new XMLParser({
    ignoreAttributes: false,    //the picture's address is an attribute: <enclosure url="...">
    attributeNamePrefix: "",    //so it reads as enclosure.url instead of enclosure["@_url"]
    //an event with one category would come back as a string, this keeps it an array every time
    //(same for <host>: an event run by two organizations has two of them)
    isArray: (tagName) => tagName === "item" || tagName === "category" || tagName === "host",
});

//the feed's description is a chunk of html holding the name, the description, and the times
//we only want the description part, as plain text, so no html from PIN ever reaches our pages
function descriptionToText(html) {
    //grab what's inside <div class="p-description description"> ... </div>
    const match = String(html || "").match(/<div class="p-description description">([\s\S]*?)<\/div>\s*<div>/);
    const inner = match ? match[1] : "";
    const text = inner
        .replace(/<\/p>|<br\s*\/?>/gi, "\n")  //paragraph ends and line breaks become new lines
        .replace(/<[^>]*>/g, "");             //every other tag is removed
    return he.decode(text).replace(/ /g, " ").trim(); //&nbsp; decodes to a special space, make it a normal one
}

//a plain tag like <title>Hi</title> parses to the string "Hi"
//but a tag with an attribute, like <start xmlns="events">Mon...</start>, parses to
//an object { "#text": "Mon...", xmlns: "events" }, so this gets the text out either way
function textOf(value) {
    if (value === undefined || value === null)
        return "";
    if (typeof value === "object")
        return String(value["#text"] ?? "");
    return String(value);
}

//turns one <item> from the feed into the list of values for one row in the events table
function itemToRow(item) {
    //the guid looks like https://pin.gsu.edu/event/12904577, the number on the end is PIN's id
    const id = Number(textOf(item.guid).split("/").pop());
    const categories = item.category || [];
    const location = textOf(item.location);
    //<host> is the organization running the event; when there are several, join them with commas
    const hosts = (item.host || []).map((host) => he.decode(textOf(host)).trim()).join(", ");
    //which campus it's on shows up as a category that starts with a star, like "*Atlanta Campus"
    const campusTag = categories.map(textOf).find((name) => name.startsWith("*"));
    return [
        id,
        he.decode(textOf(item.title)).slice(0, 255),
        descriptionToText(textOf(item.description)),
        location ? location.slice(0, 255) : null,
        item.enclosure ? item.enclosure.url : null,
        //the first category is PIN's theme (Social, Arts, ...), the rest are tags
        categories.length > 0 ? textOf(categories[0]) : null,
        new Date(textOf(item.start)),   //the feed gives times in GMT, Date keeps track of that for us
        new Date(textOf(item.end)),
        textOf(item.link),
        hosts ? hosts.slice(0, 255) : null,
        //drop the star and the word Campus: "*Atlanta Campus" is saved as "Atlanta"
        campusTag ? campusTag.replace("*", "").replace(" Campus", "").trim().slice(0, 60) : null,
    ];
}

//downloads the feed and saves every event, calls done(err, count) when finished
async function syncPinEvents(conn, done) {
    try {
        const response = await fetch(FEED_URL);
        if (!response.ok)
            throw new Error("PIN feed answered with status " + response.status);
        const xml = await response.text();

        const items = parser.parse(xml).rss.channel.item || [];
        const rows = items
            .filter((item) => textOf(item.status) === "confirmed")  //skip cancelled events
            .map(itemToRow)
            .filter((row) => Number.isInteger(row[0]) && !isNaN(row[6]) && !isNaN(row[7])); //skip anything malformed

        if (rows.length === 0)
            return done(null, 0);

        //one query for all the rows: "VALUES ?" with a list of lists inserts them all at once
        //ON DUPLICATE KEY UPDATE: if the id is already in the table, update that row instead of failing
        //(so an event that changed its time or room on PIN gets corrected here too)
        const query = `
            INSERT INTO events (id, title, description, location, image_url, category, starts_at, ends_at, url, host, campus)
            VALUES ? AS new
            ON DUPLICATE KEY UPDATE
                title = new.title,
                description = new.description,
                location = new.location,
                image_url = new.image_url,
                category = new.category,
                starts_at = new.starts_at,
                ends_at = new.ends_at,
                url = new.url,
                host = new.host,
                campus = new.campus`;
        conn.query(query, [rows], (err) => done(err, rows.length));
    } catch (err) {
        done(err);
    }
}

//runs a sync right away, then again every 6 hours for as long as the server is up
function startPinSync(conn) {
    function run() {
        syncPinEvents(conn, (err, count) => {
            //a failed sync isn't fatal, the events already saved keep showing
            if (err)
                console.log("PIN sync failed:", err.message);
            else
                console.log(`PIN sync saved ${count} events`);
        });
    }
    run();
    setInterval(run, SYNC_EVERY_MS);
}

module.exports = { startPinSync, syncPinEvents };
