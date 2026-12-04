import Loader from "../components/Loader.jsx";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useOutletContext, useParams } from "react-router";
import api from "../api.js";
import Avatar from "../components/Avatar.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { BigField } from "../components/Field.jsx";
import GroupChat from "../components/GroupChat.jsx";
import { StatusPill } from "../components/GroupCard.jsx";
import ReportDialog from "../components/ReportDialog.jsx";
import Seats from "../components/Seats.jsx";
import { downloadCalendarFile } from "../calendar.js";
import { MIN_GROUP_SIZE, countdown, isPast, placeText, timeLabel, whenLabel } from "../format.js";
import { errorMessage, useFetch } from "../useFetch.js";

const TWO_HOURS_MS = 1000 * 60 * 60 * 2;

// what each check-in status says next to a member's name
const ARRIVAL_LABELS = { omw: "On the way", here: "Here" };

// One group's page: the plan, where and when to meet, who's in, and everything you can do about it
function GroupDetail() {
    const { id } = useParams();
    const { user } = useOutletContext();
    const navigate = useNavigate();
    const location = useLocation();
    const { data, error, reload } = useFetch(`/groups/${id}`);

    const [joinMessage, setJoinMessage] = useState("");
    const [actionError, setActionError] = useState("");
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    // the "are you sure?" pop-up that's open right now, or null when there isn't one
    const [ask, setAsk] = useState(null);
    const [celebrate, setCelebrate] = useState(false); // true right after the group reaches 3 people
    const [reporting, setReporting] = useState(null);  // the person being reported, when the pop-up is open

    // Check for changes every 20 seconds, so new members and check-ins show up without a refresh.
    useEffect(() => {
        const timer = setInterval(reload, 20000);
        return () => clearInterval(timer);
        // reload is a new function on every render, so it's left out of the list on purpose:
        // the timer should start once and keep going
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>This group didn't load.</strong> {error}</p>
                <Link className="button button-quiet" to="/groups">Back to groups</Link>
            </div>
        );
    if (!data)
        return <Loader />;

    const group = data.group;
    const isMember = group.my_status === "member";
    const isHost = Boolean(group.is_host);
    const over = isPast(group);
    const full = group.member_count >= group.capacity;
    const place = placeText(group.place);
    const host = { id: group.host_id, name: group.host_name, photo_v: group.host_photo_v };
    const me = group.members.find((member) => member.id === user.id);
    const everyoneHere = group.members.length >= MIN_GROUP_SIZE && group.members.every((member) => member.arrival === "here");
    // the check-in buttons appear two hours before the meet up and stay until the plan is over
    const checkInOpen = isMember && !over && new Date(group.meet_at) - new Date() < TWO_HOURS_MS;
    const untilMeet = countdown(group.meet_at);

    // Every button on this page does the same three things: send a request, show an error if it failed,
    // and reload the group. This does that for whatever request it's given.
    async function run(request, after) {
        if (busy)
            return;
        setBusy(true);
        setActionError("");
        try {
            await request();
            if (after)
                after();
            reload();
        } catch (err) {
            setActionError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    // the group becomes "on" when its third member arrives, so if there were 2 before, celebrate
    function celebrateIfThird() {
        if (group.member_count === MIN_GROUP_SIZE - 1)
            setCelebrate(true);
    }

    function join() {
        run(() => api.post(`/groups/${id}/join`, { message: joinMessage }), group.approval === "open" ? celebrateIfThird : null);
    }

    function leave() {
        const go = () => {
            setAsk(null);
            run(() => api.delete(`/groups/${id}/join`));
        };
        // taking back a request needs no warning, but leaving a group you're in gets an "are you sure?"
        if (!isMember)
            return go();
        setAsk({ title: "Leave this group?", text: "Your spot opens up for someone else.", confirmLabel: "Leave group", onConfirm: go });
    }

    function answerRequest(person, action) {
        run(() => api.put(`/groups/${id}/requests/${person.id}`, { action }), action === "approve" ? celebrateIfThird : null);
    }

    function removeMember(person) {
        setAsk({
            title: `Remove ${person.name}?`,
            text: "They'll be taken out of the group.",
            confirmLabel: "Remove",
            onConfirm: () => {
                setAsk(null);
                run(() => api.delete(`/groups/${id}/members/${person.id}`));
            },
        });
    }

    // the Cancel group button only opens the "are you sure?" pop-up; this runs if they say yes
    function askToCancel() {
        setAsk({ title: "Cancel this group?", text: "Everyone in it will be told, and it can't be undone.", confirmLabel: "Cancel group", onConfirm: cancelGroup });
    }

    async function cancelGroup() {
        setAsk(null);
        try {
            await api.delete(`/groups/${id}`);
            navigate("/plans", { state: { message: "The group was cancelled." } });
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    // "Tell a friend": copies a short summary of the plan, so someone outside the group knows where you'll be
    async function copyPlan() {
        const names = group.members.map((member) => member.name).join(", ");
        const summary = `I'm going to ${group.title} with a Pull Up group. We're meeting at ${group.meet_spot}, ${whenLabel(group.meet_at)}. Going: ${names}. ${window.location.href}`;
        try {
            await navigator.clipboard.writeText(summary);
            setCopied(true);
        } catch {
            // some browsers refuse to let a page copy; window.prompt shows the text in a box they can copy from by hand
            window.prompt("Copy this and send it to a friend:", summary);
        }
    }

    return (
        <article className="detail group-detail">
            <Link className="back-link" to={group.event_id ? `/events/${group.event_id}` : "/groups"}>
                {group.event_id ? "Back to the event" : "All groups"}
            </Link>

            {/* the "saved" or "group is up" message handed over by the form page */}
            {location.state?.message && <p className="flash" role="status">{location.state.message}</p>}

            <header className="group-head">
                <div className="group-head-pills">
                    {/* celebrate adds a class that plays a one-time burst of dots around the pill */}
                    <span className={celebrate ? "burst" : undefined}><StatusPill group={group} /></span>
                    {group.crew_name && <span className="pill pill-crew">{group.crew_name} only</span>}
                    {group.vibe && <span className="tag tag-vibe">{group.vibe}</span>}
                </div>
                <h1>{group.title}</h1>
                <p className="detail-host">
                    {dayPart(group)}
                    {place && <>, at {place}</>}
                </p>
                {celebrate && <p className="flash" role="status">That's three. It's on.</p>}
            </header>

            {/* the most important thing on the page: where and when to meet */}
            <section className="meet-panel" aria-label="Meet up">
                <p className="meet-label">Meet first at</p>
                <p className="meet-spot">{group.meet_spot}</p>
                <p className="meet-time">
                    {whenLabel(group.meet_at)}
                    {!over && untilMeet && <span className="meet-countdown">{untilMeet}</span>}
                </p>
                {everyoneHere && <p className="meet-here">Everyone's here. Walk in together.</p>}
            </section>

            {actionError && <p className="form-alert" role="alert">{actionError}</p>}

            {/* ---- what you can do, which depends on who you are to this group ---- */}

            {over && <p className="muted">This one already happened.</p>}

            {/* a visitor: join, or ask to */}
            {!over && !group.my_status && (
                <section className="action-box">
                    {full ? (
                        <p><strong>This group is full.</strong> {group.event_id && <Link to={`/events/${group.event_id}`}>See other groups for this event</Link>}</p>
                    ) : user.photo_v === 0 ? (
                        // no photo yet: send them to their profile, and remember this page so they can come straight back
                        <>
                            <p><strong>Add a profile photo to join.</strong> Everyone in a group has one, so you can all recognize each other at the meet up.</p>
                            <Link className="button button-primary" to="/profile" state={{ from: location.pathname }}>Add a photo</Link>
                        </>
                    ) : group.approval === "open" ? (
                        <>
                            <p><strong>Anyone can join this one.</strong> You'll be in right away.</p>
                            <button className="button button-primary" type="button" aria-disabled={busy} onClick={join}>Join group</button>
                        </>
                    ) : (
                        <>
                            <BigField
                                label={`Say hi to ${group.host_name}`}
                                control="textarea"
                                optional
                                rows="2"
                                maxLength="280"
                                value={joinMessage}
                                onChange={(event) => setJoinMessage(event.target.value)}
                                hint="The host approves each request. A quick hello helps."
                            />
                            <button className="button button-primary" type="button" aria-disabled={busy} onClick={join}>Ask to join</button>
                        </>
                    )}
                </section>
            )}

            {/* someone waiting on the host */}
            {!over && group.my_status === "pending" && (
                <section className="action-box">
                    <p><strong>Request sent.</strong> Hosts usually answer within a few hours, and you'll get a notification either way.</p>
                    <button className="button button-quiet" type="button" aria-disabled={busy} onClick={leave}>Take back request</button>
                </section>
            )}

            {/* the host: requests to answer */}
            {isHost && data.group.requests.length > 0 && (
                <section className="detail-section">
                    <h2>Waiting on you<span className="dot">.</span></h2>
                    <ul className="people-list">
                        {group.requests.map((person) => (
                            <li key={person.id}>
                                <Avatar person={person} />
                                <div className="people-main">
                                    <Link to={`/people/${person.id}`}>{person.name}</Link>
                                    {(person.major || person.class_year) && <p className="muted">{[person.class_year, person.major].filter(Boolean).join(", ")}</p>}
                                    {person.message && <p className="request-note">"{person.message}"</p>}
                                </div>
                                <div className="people-actions">
                                    <button className="button button-primary button-small" type="button" onClick={() => answerRequest(person, "approve")}>Approve</button>
                                    <button className="button button-quiet button-small" type="button" onClick={() => answerRequest(person, "decline")}>Decline</button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {/* a member near meet up time: the check-in */}
            {checkInOpen && (
                <section className="action-box">
                    <p><strong>Heading over?</strong> Let the group know where you are.</p>
                    <div className="button-row" role="group" aria-label="Check in">
                        <button className="chip" type="button" aria-pressed={me.arrival === "omw"} onClick={() => run(() => api.put(`/groups/${id}/arrival`, { arrival: me.arrival === "omw" ? "none" : "omw" }))}>
                            On my way
                        </button>
                        <button className="chip" type="button" aria-pressed={me.arrival === "here"} onClick={() => run(() => api.put(`/groups/${id}/arrival`, { arrival: me.arrival === "here" ? "none" : "here" }))}>
                            I'm here
                        </button>
                    </div>
                </section>
            )}

            <section className="detail-section">
                <div className="section-head">
                    <h2>Who's in<span className="dot">.</span></h2>
                    <p className="muted">{group.member_count} of {group.capacity} spots</p>
                </div>
                <Seats group={group} />
                {group.member_count < MIN_GROUP_SIZE && !over && (
                    <p className="muted">
                        {MIN_GROUP_SIZE - group.member_count} more and it's on. A group needs {MIN_GROUP_SIZE} people so nobody ends up one-on-one with a stranger.
                    </p>
                )}
                <ul className="people-list">
                    {group.members.map((member) => (
                        <li key={member.id}>
                            <Avatar person={member} />
                            <div className="people-main">
                                <Link to={`/people/${member.id}`}>{member.name}</Link>
                                {member.id === group.host_id && <span className="role">Host</span>}
                                {member.id === user.id && <span className="role">You</span>}
                            </div>
                            {ARRIVAL_LABELS[member.arrival] && <span className={"pill pill-" + member.arrival}>{ARRIVAL_LABELS[member.arrival]}</span>}
                            {isHost && member.id !== user.id && !over && (
                                <button className="link-button" type="button" onClick={() => removeMember(member)}>Remove</button>
                            )}
                        </li>
                    ))}
                </ul>
            </section>

            {group.details && (
                <section className="detail-section">
                    <h2>From the host<span className="dot">.</span></h2>
                    <p className="detail-description">{group.details}</p>
                </section>
            )}

            {/* members only: the chat and the handy buttons */}
            {isMember && <GroupChat group={group} me={user} />}

            {isMember && !over && (
                <div className="button-row">
                    <button className="button button-quiet button-small" type="button" onClick={() => downloadCalendarFile(group)}>Add to calendar</button>
                    <button className="button button-quiet button-small" type="button" onClick={copyPlan}>{copied ? "Copied" : "Tell a friend"}</button>
                    {isHost && <Link className="button button-quiet button-small" to={`/groups/${id}/edit`}>Edit group</Link>}
                    {isHost
                        ? <button className="button button-danger-quiet button-small" type="button" onClick={askToCancel}>Cancel group</button>
                        : <button className="button button-danger-quiet button-small" type="button" onClick={leave}>Can't make it</button>}
                </div>
            )}

            {/* an admin who isn't the host can still take a group down */}
            {user.is_admin && !isHost && (
                <div className="button-row">
                    <button className="button button-danger-quiet button-small" type="button" onClick={askToCancel}>Remove group (admin)</button>
                </div>
            )}

            <aside className="safety">
                <h2>Stay safe</h2>
                <ul>
                    <li>Meet at the public spot above, not somewhere private.</li>
                    <li>Tell a friend where you're going. The "Tell a friend" button copies the plan for you.</li>
                    <li>Get there and get home on your own. Don't ride with someone you just met.</li>
                    <li>If something feels off, leave. In an emergency call 911 or GSU Police.</li>
                </ul>
                {!isHost && (
                    <p>
                        Something wrong with this group? <button className="link-button" type="button" onClick={() => setReporting(host)}>Report the host</button>
                    </p>
                )}
            </aside>

            {reporting && <ReportDialog person={reporting} groupId={group.id} onClose={() => setReporting(null)} />}
            {ask && <ConfirmDialog {...ask} onCancel={() => setAsk(null)} />}
        </article>
    );
}

// the line under the title: the event's day and time, with a link back to it for PIN groups
function dayPart(group) {
    const when = `${whenLabel(group.starts_at)}${group.ends_at ? " to " + timeLabel(group.ends_at) : ""}`;
    if (group.event_id)
        return <>A group for <Link to={`/events/${group.event_id}`}>this PIN event</Link>, {when}</>;
    return <>A student plan, {when}</>;
}

export default GroupDetail;
