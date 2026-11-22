import { useState } from "react";
import { Link, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router";
import api from "../api.js";
import { BigField, Field } from "../components/Field.jsx";
import { MEET_SPOTS, VIBES } from "../constants.js";
import { dayLabel, timeLabel, toInputValue } from "../format.js";
import { errorMessage, useFetch } from "../useFetch.js";

const HALF_HOUR_MS = 1000 * 60 * 30;

// What the form's boxes hold when it first opens: the group's current values when editing,
// sensible guesses when starting a new one.
function startingValues(event, group, crewId) {
    // When the plan starts: the group's or event's own time, or tomorrow at 6 PM for a brand new plan.
    const tomorrowEvening = new Date();
    tomorrowEvening.setDate(tomorrowEvening.getDate() + 1);
    tomorrowEvening.setHours(18, 0, 0, 0);
    const planStart = new Date(group?.starts_at || event?.starts_at || tomorrowEvening);
    // When to meet: half an hour before the plan, unless that's already in the past
    const soon = new Date(Date.now() + HALF_HOUR_MS);
    const defaultMeet = new Date(Math.max(planStart.getTime() - HALF_HOUR_MS, soon.getTime()));

    return {
        title: group?.title || "",
        place: group?.place || "",
        starts_at: toInputValue(planStart),
        meet_spot: group?.meet_spot || "",
        meet_at: toInputValue(group?.meet_at || defaultMeet),
        capacity: group?.capacity || 6,
        approval: group?.approval || "request",
        vibe: group?.vibe || "",
        crew_id: crewId || "",
        details: group?.details || "",
    };
}

// The form itself, shared by "start a group" and "edit group".
//   event - the PIN event the group is for (null for a custom plan)
//   group - the group being edited (null when starting a new one)
//   crews - the crews you're in, for the "who can see this" choice
//   crewId - a crew to pre-pick (when you came from a crew's page)
function GroupFormBody({ event, group, crews, crewId }) {
    const navigate = useNavigate();
    const isCustom = !event && !(group && group.event_id);

    // passing a function to useState means the starting values are worked out once, when the form first appears
    const [form, setForm] = useState(() => startingValues(event, group, crewId));
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);

    // every input shares this handler; event.target.name says which box it was
    function handleChange(changeEvent) {
        const { name, value } = changeEvent.target;
        setForm({ ...form, [name]: value });
    }

    async function handleSubmit(submitEvent) {
        submitEvent.preventDefault();
        if (sending)
            return;
        setError("");

        // the same checks the server makes, done here first so the answer is instant
        if (isCustom && (!form.title.trim() || !form.place.trim()))
            return setError("Give your plan a name and say where it happens.");
        if (!form.meet_spot.trim())
            return setError("Pick a spot on campus to meet.");
        // an emptied date box holds "", and new Date("") isn't a real date (isNaN catches that)
        if (isNaN(new Date(form.meet_at)) || (isCustom && isNaN(new Date(form.starts_at))))
            return setError("Fill in the date and time.");

        // the date boxes hold local time as text; new Date(...).toISOString() turns it into
        // an exact moment the server can't misread, whatever time zone it's in
        const payload = {
            ...form,
            capacity: Number(form.capacity),
            meet_at: new Date(form.meet_at).toISOString(),
            starts_at: isCustom ? new Date(form.starts_at).toISOString() : undefined,
            event_id: event ? event.id : undefined,
            crew_id: form.crew_id || undefined,
        };

        setSending(true);
        try {
            if (group) {
                await api.put(`/groups/${group.id}`, payload);
                navigate(`/groups/${group.id}`, { state: { message: "Your changes are saved." } });
            } else {
                const response = await api.post("/groups", payload);
                navigate(`/groups/${response.data.id}`, { state: { message: "Your group is up. Now it just needs people." } });
            }
        } catch (err) {
            setError(errorMessage(err));
            setSending(false);
        }
    }

    return (
        <form className="form-page" onSubmit={handleSubmit} noValidate>
            <Link className="back-link" to={group ? `/groups/${group.id}` : event ? `/events/${event.id}` : "/groups"}>Back</Link>
            <h1>{group ? "Edit your group" : event ? "Start a group" : "Make a plan"}<span className="dot">.</span></h1>

            {/* a group for a PIN event shows the event, so there's nothing to type about the plan itself */}
            {event && (
                <p className="form-context">
                    For <strong>{event.title}</strong>, {dayLabel(event.starts_at)} at {timeLabel(event.starts_at)}
                </p>
            )}

            {error && <p className="form-alert" role="alert">{error}</p>}

            {isCustom && (
                <fieldset className="form-section">
                    <legend>The plan</legend>
                    <Field label="What's the plan?" name="title" value={form.title} onChange={handleChange} placeholder="Ramen run after class" maxLength="120" required />
                    <Field label="Where does it happen?" name="place" value={form.place} onChange={handleChange} placeholder="Ponce City Market" maxLength="255" required />
                    <Field label="When does it start?" type="datetime-local" name="starts_at" value={form.starts_at} onChange={handleChange} required />
                </fieldset>
            )}

            <fieldset className="form-section">
                <legend>The meet up</legend>
                <Field
                    label="Where on campus do you meet first?"
                    name="meet_spot"
                    value={form.meet_spot}
                    onChange={handleChange}
                    hint="Pick somewhere public and easy to find, or type your own."
                    maxLength="120"
                    required
                />
                {/* one tap fills the box above with a well-known spot */}
                <div className="chip-wrap" role="group" aria-label="Suggested meeting spots">
                    {MEET_SPOTS.map((spot) => (
                        <button key={spot} type="button" className="chip" aria-pressed={form.meet_spot === spot} onClick={() => setForm({ ...form, meet_spot: spot })}>
                            {spot}
                        </button>
                    ))}
                </div>
                <Field label="What time do you meet?" type="datetime-local" name="meet_at" value={form.meet_at} onChange={handleChange} required />
            </fieldset>

            <fieldset className="form-section">
                <legend>The group</legend>
                <div className="field-row">
                    <BigField label="Group size" control="select" name="capacity" value={form.capacity} onChange={handleChange} hint="Counting you. It's on once 3 are in.">
                        {[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((size) => <option key={size} value={size}>{size} people</option>)}
                    </BigField>
                    <BigField label="Who can join?" control="select" name="approval" value={form.approval} onChange={handleChange}>
                        <option value="request">I approve each request</option>
                        <option value="open">Anyone can join right away</option>
                    </BigField>
                </div>

                {/* crew-only is decided when the group is made, so it isn't offered when editing */}
                {!group && crews.length > 0 && (
                    <BigField label="Who can see it?" control="select" name="crew_id" value={form.crew_id} onChange={handleChange} hint="A crew-only group is hidden from everyone else, and your crew gets notified.">
                        <option value="">Every GSU student</option>
                        {crews.map((crew) => <option key={crew.id} value={crew.id}>Only my crew: {crew.name}</option>)}
                    </BigField>
                )}

                <div className="field">
                    <span className="field-label" id="vibe-label">Vibe <span className="field-optional">Optional</span></span>
                    <div className="chip-wrap" role="group" aria-labelledby="vibe-label">
                        {VIBES.map((vibe) => (
                            // tapping the vibe that's already picked un-picks it
                            <button key={vibe} type="button" className="chip" aria-pressed={form.vibe === vibe} onClick={() => setForm({ ...form, vibe: form.vibe === vibe ? "" : vibe })}>
                                {vibe}
                            </button>
                        ))}
                    </div>
                </div>

                <BigField
                    label="Note for people thinking of joining"
                    control="textarea"
                    name="details"
                    value={form.details}
                    onChange={handleChange}
                    optional
                    rows="3"
                    maxLength="500"
                    placeholder="First time going to one of these, come hang."
                />
            </fieldset>

            <div className="form-actions">
                <button className="button button-primary" type="submit" aria-disabled={sending}>
                    {sending ? "Saving..." : group ? "Save changes" : "Post group"}
                </button>
            </div>
        </form>
    );
}

// /groups/new, /groups/new?event=123, or /groups/new?crew=4
export function NewGroup() {
    // useSearchParams reads the part of the address after the question mark
    const [searchParams] = useSearchParams();
    const { user } = useOutletContext();
    const location = useLocation();
    const eventId = searchParams.get("event");
    // passing null to useFetch means "don't load anything", which is the case for a custom plan
    const event = useFetch(eventId ? `/events/${eventId}` : null);
    const crews = useFetch("/crews");

    // a host needs a profile photo like everyone else in a group, so ask for it before they fill the form in
    if (user.photo_v === 0)
        return (
            <div className="notice">
                <p><strong>Add a profile photo first.</strong> Everyone in a group has one, so you can all recognize each other at the meet up.</p>
                {/* "from" remembers this page (and its ?event=) so the profile page can send them back */}
                <Link className="button button-primary" to="/profile" state={{ from: location.pathname + location.search }}>Add a photo</Link>
            </div>
        );
    if (event.error)
        return <div className="notice" role="alert"><p><strong>That event didn't load.</strong> {event.error}</p></div>;
    // wait until everything the form needs has arrived
    if ((eventId && !event.data) || !crews.data)
        return <p className="page-loading">Loading...</p>;

    return <GroupFormBody event={event.data?.event || null} group={null} crews={crews.data.crews} crewId={searchParams.get("crew")} />;
}

// /groups/12/edit
export function EditGroup() {
    const { id } = useParams();
    const { data, error } = useFetch(`/groups/${id}`);

    if (error)
        return <div className="notice" role="alert"><p><strong>That group didn't load.</strong> {error}</p></div>;
    if (!data)
        return <p className="page-loading">Loading...</p>;
    if (!data.group.is_host)
        return <div className="notice"><p><strong>Only the host can edit this group.</strong></p></div>;

    const group = data.group;
    // for a PIN group, the event's name and time are already on the group the server sent
    const event = group.event_id ? { id: group.event_id, title: group.title, starts_at: group.starts_at } : null;
    return <GroupFormBody event={event} group={group} crews={[]} crewId="" />;
}
