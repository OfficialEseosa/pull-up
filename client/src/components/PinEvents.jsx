import { useState } from "react";
import { Link } from "react-router";
import { CATEGORIES } from "../constants.js";
import { ONE_DAY_MS, dayLabel, eventTimeText, placeText, startOfDay } from "../format.js";
import { useFetch } from "../useFetch.js";

// the choices in the "when" filter
const WHEN_OPTIONS = [
    { value: "all", label: "Any time" },
    { value: "today", label: "Today" },
    { value: "week", label: "Next 7 days" },
];

const PAGE_SIZE = 24; // how many events show before you press "Show more"

// PIN lists months-long things (exhibits, study hours) as events.
// Anything that started more than a day ago counts as "ongoing" and gets its own group.
function isOngoing(event, now) {
    return new Date(event.starts_at) < now - ONE_DAY_MS;
}

// the heading an event goes under: "Today", "Tomorrow", "Wed, Dec 2", or "Ongoing"
function groupLabel(event, now) {
    if (isOngoing(event, now))
        return "Ongoing";
    if (new Date(event.starts_at) <= now) // started earlier today (or late last night) and still going
        return "Today";
    return dayLabel(event.starts_at);
}

// The picture on an event (a wide poster in the grid, a square on the event's own page). Falls back to a colored tile with a letter when PIN has no picture.
export function EventMedia({ event }) {
    // flips to true if the picture's address turns out to be broken, so we can show the placeholder instead
    const [imageFailed, setImageFailed] = useState(false);
    const label = CATEGORIES[event.category];
    // each category has its own color in index.css, picked by a class like "cat-arts"
    const colorClass = "cat-" + String(event.category || "none").toLowerCase();

    return (
        <div className={"event-media " + colorClass}>
            {event.image_url && !imageFailed
                // alt="" because the picture is decoration, the title already says what the event is
                ? <img src={event.image_url} alt="" loading="lazy" width="96" height="96" onError={() => setImageFailed(true)} />
                // no picture: a colored tile with the category's (or the title's) first letter
                : <span aria-hidden="true">{(label || event.title).charAt(0)}</span>}
        </div>
    );
}

// One event in the grid: the poster on top, the details under it, like a flyer on a board
// (index is the card's place in its row of the list, used to stagger the fade in)
function EventCard({ event, now, index }) {
    const label = CATEGORIES[event.category];
    const colorClass = "cat-" + String(event.category || "none").toLowerCase();
    const started = new Date(event.starts_at) <= now;
    const place = placeText(event.location);

    return (
        // --i feeds the animation-delay in index.css, so the cards appear one after another
        <article className="event" style={{ "--i": Math.min(index, 8) }}>
            <div className="event-poster">
                <EventMedia event={event} />
                {/* the labels sit on top of the poster's corners */}
                {label && <span className={"tag poster-tag " + colorClass}>{label}</span>}
                {event.group_count > 0 && (
                    <span className="tag poster-tag poster-tag-groups">{event.group_count} {event.group_count === 1 ? "group" : "groups"} going</span>
                )}
            </div>
            <div className="event-body">
                <p className={started ? "event-time is-live" : "event-time"}>
                    {started && !isOngoing(event, now) && <span className="live-dot" aria-hidden="true"></span>}
                    {started && !isOngoing(event, now) && "Happening now. "}
                    {/* <time> gives browsers and screen readers the exact machine-readable date */}
                    <time dateTime={event.starts_at}>{eventTimeText(event, now)}</time>
                </p>
                <h3 className="event-title">
                    {/* the link's ::after in index.css stretches over the whole card, so clicking anywhere opens the event's page */}
                    <Link to={`/events/${event.id}`}>{event.title}</Link>
                </h3>
                {place && <p className="event-place">{place}</p>}
                {/* only shows when there's someone to count */}
                {event.interested_count > 0 && <p className="event-interested">{event.interested_count} interested</p>}
            </div>
            {/* who's putting it on, along the bottom edge of the card */}
            {event.host && <p className="event-host">{event.host}</p>}
        </article>
    );
}

// Gray placeholders shaped like the cards, shown while the real ones load.
// The events page passes grid so they match its poster cards; the group lists keep the plain rows.
export function EventSkeletons({ grid = false }) {
    return (
        // aria-busy tells screen readers this area is still loading
        <div className={grid ? "event-grid" : "event-list"} aria-busy="true">
            <p className="visually-hidden">Loading</p>
            {[1, 2, 3, 4, 5, 6].map((n) => (
                <div className="event skeleton" key={n} aria-hidden="true">
                    <div className="event-media"></div>
                    <div className="event-body">
                        <div className="skeleton-line short"></div>
                        <div className="skeleton-line"></div>
                        <div className="skeleton-line medium"></div>
                    </div>
                </div>
            ))}
        </div>
    );
}

// The searchable, filterable list of upcoming PIN events on the home page
function PinEvents() {
    // useFetch asks the server for the events; data stays undefined while it's loading
    const { data, error, reload } = useFetch("/events");

    // the filters, plus how many events are showing
    const [search, setSearch] = useState("");
    const [when, setWhen] = useState("all");
    const [category, setCategory] = useState("all");
    const [campus, setCampus] = useState("all");
    const [onlyWithGroups, setOnlyWithGroups] = useState(false);
    const [limit, setLimit] = useState(PAGE_SIZE);

    // "now" is saved once when the list first appears, so every card agrees on what time it is
    const [now] = useState(() => new Date());

    // changing any filter also goes back to the first page of results
    function changeFilter(setter, value) {
        setter(value);
        setLimit(PAGE_SIZE);
    }

    function clearFilters() {
        setSearch("");
        setWhen("all");
        setCategory("all");
        setCampus("all");
        setOnlyWithGroups(false);
        setLimit(PAGE_SIZE);
    }

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>The events didn't load.</strong> {error}</p>
                <button className="button button-quiet" type="button" onClick={reload}>Try again</button>
            </div>
        );
    if (!data)
        return <EventSkeletons grid />;

    const events = data.events;
    // only offer the categories and campuses that actually have events right now
    const categoriesInUse = Object.keys(CATEGORIES).filter((name) => events.some((event) => event.category === name));
    // new Set(...) drops the repeats, so each campus is listed once
    const campusesInUse = [...new Set(events.map((event) => event.campus).filter(Boolean))].sort();

    // the latest start time an event can have and still pass the "when" filter
    // (every event from the server hasn't ended yet, so this one check covers ongoing events too)
    let latestStart = null;
    if (when === "today")
        latestStart = new Date(startOfDay(now).getTime() + ONE_DAY_MS);
    if (when === "week")
        latestStart = new Date(now.getTime() + 7 * ONE_DAY_MS);

    const words = search.trim().toLowerCase();
    const matching = events.filter((event) => {
        if (category !== "all" && event.category !== category)
            return false;
        if (campus !== "all" && event.campus !== campus)
            return false;
        if (onlyWithGroups && event.group_count === 0)
            return false;
        if (latestStart && new Date(event.starts_at) >= latestStart)
            return false;
        // the search looks in the title, the location, the host, and the description
        if (words && !`${event.title} ${event.location} ${event.host} ${event.description}`.toLowerCase().includes(words))
            return false;
        return true;
    });

    // the server already sorted the events, so walking down the list and starting a new group
    // every time the heading changes is enough to group them by day
    const groups = [];
    for (const event of matching.slice(0, limit)) {
        const label = groupLabel(event, now);
        const lastGroup = groups[groups.length - 1];
        if (lastGroup && lastGroup.label === label)
            lastGroup.events.push(event);
        else
            groups.push({ label, events: [event] });
    }

    const filtering = search !== "" || when !== "all" || category !== "all" || campus !== "all" || onlyWithGroups;

    return (
        <section className="events" aria-label="Upcoming PIN events">
            <div className="filters">
                <div className="filter-row">
                    <label className="visually-hidden" htmlFor="event-search">Search events</label>
                    <input
                        id="event-search"
                        className="search-input"
                        type="search"
                        placeholder="Search by name, place, or organization"
                        value={search}
                        onChange={(event) => changeFilter(setSearch, event.target.value)}
                    />
                    <label className="visually-hidden" htmlFor="event-campus">Campus</label>
                    <select id="event-campus" className="campus-select" value={campus} onChange={(event) => changeFilter(setCampus, event.target.value)}>
                        <option value="all">All campuses</option>
                        {campusesInUse.map((name) => <option key={name}>{name}</option>)}
                    </select>
                </div>
                {/* aria-pressed tells screen readers which button in each row is the one switched on */}
                <div className="chip-row" role="group" aria-label="When">
                    {WHEN_OPTIONS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            className="chip"
                            aria-pressed={when === option.value}
                            onClick={() => changeFilter(setWhen, option.value)}
                        >
                            {option.label}
                        </button>
                    ))}
                    <button type="button" className="chip" aria-pressed={onlyWithGroups} onClick={() => changeFilter(setOnlyWithGroups, !onlyWithGroups)}>
                        Groups going
                    </button>
                </div>
                <div className="chip-row" role="group" aria-label="Category">
                    <button type="button" className="chip" aria-pressed={category === "all"} onClick={() => changeFilter(setCategory, "all")}>
                        All kinds
                    </button>
                    {categoriesInUse.map((name) => (
                        <button
                            key={name}
                            type="button"
                            className="chip"
                            aria-pressed={category === name}
                            onClick={() => changeFilter(setCategory, name)}
                        >
                            {CATEGORIES[name]}
                        </button>
                    ))}
                </div>
            </div>

            <div className="results-bar">
                {/* role="status" makes screen readers announce the new count when a filter changes */}
                <p role="status">{matching.length} {matching.length === 1 ? "event" : "events"}</p>
                {filtering && <button className="link-button" type="button" onClick={clearFilters}>Clear filters</button>}
            </div>

            {matching.length === 0 && (
                <div className="notice">
                    <p><strong>Nothing matches that.</strong> Try a different word, or widen the dates.</p>
                    <button className="button button-quiet" type="button" onClick={clearFilters}>Clear filters</button>
                </div>
            )}

            {groups.map((group) => (
                <section className="day" key={group.label}>
                    {/* the orange period matches the one in the Pull Up logo */}
                    <h2 className="day-heading">{group.label}<span className="dot">.</span></h2>
                    <div className="event-grid">
                        {/* key lets React tell the cards apart, PIN's event id is already unique */}
                        {group.events.map((event, index) => <EventCard key={event.id} event={event} now={now} index={index} />)}
                    </div>
                </section>
            ))}

            {matching.length > limit && (
                <button className="button button-quiet show-more" type="button" onClick={() => setLimit(limit + PAGE_SIZE)}>
                    Show more events
                </button>
            )}
        </section>
    );
}

export default PinEvents;
