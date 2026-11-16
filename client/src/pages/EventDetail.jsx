import { useState } from "react";
import { Link, useParams } from "react-router";
import api from "../api.js";
import Avatar from "../components/Avatar.jsx";
import { EventMedia } from "../components/PinEvents.jsx";
import { CATEGORIES } from "../constants.js";
import { dayLabel, eventTimeText, placeText } from "../format.js";
import { errorMessage, useFetch } from "../useFetch.js";

// One PIN event: what it is and who's interested
function EventDetail() {
    // useParams reads the :id out of the address, so /events/123 gives id = "123"
    const { id } = useParams();
    const { data, error, reload } = useFetch(`/events/${id}`);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState("");

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>This event didn't load.</strong> {error}</p>
                <Link className="button button-quiet" to="/home">Back to events</Link>
            </div>
        );
    if (!data)
        return <p className="page-loading">Loading...</p>;

    const event = data.event;
    const place = placeText(event.location);
    const label = CATEGORIES[event.category];

    // turn "Interested" on or off, then reload so the count and the faces update
    async function toggleInterest() {
        // ignore extra clicks while the first one is still being saved
        if (busy)
            return;
        setBusy(true);
        setActionError("");
        try {
            if (event.interested)
                await api.delete(`/events/${id}/interest`);
            else
                await api.post(`/events/${id}/interest`);
            reload();
        } catch (err) {
            setActionError(errorMessage(err));
        } finally {
            // finally runs whether the request worked or not, so the button never stays stuck
            setBusy(false);
        }
    }

    return (
        <article className="detail">
            <Link className="back-link" to="/home">All events</Link>

            <header className="detail-head">
                <EventMedia event={event} />
                <div>
                    {label && <span className={"tag cat-" + event.category.toLowerCase()}>{label}</span>}
                    <h1>{event.title}</h1>
                    {event.host && <p className="detail-host">Hosted by {event.host}</p>}
                </div>
            </header>

            {/* dl is a "description list": pairs of a label (dt) and its value (dd) */}
            <dl className="facts">
                <div>
                    <dt>When</dt>
                    <dd>{dayLabel(event.starts_at)}, {eventTimeText(event, new Date())}</dd>
                </div>
                {place && (
                    <div>
                        <dt>Where</dt>
                        <dd>{place}</dd>
                    </div>
                )}
                {event.campus && (
                    <div>
                        <dt>Campus</dt>
                        <dd>{event.campus}</dd>
                    </div>
                )}
            </dl>

            <div className="detail-actions">
                {/* aria-pressed tells screen readers whether the button is switched on */}
                <button className={event.interested ? "button button-on" : "button button-quiet"} type="button" aria-pressed={Boolean(event.interested)} aria-disabled={busy} onClick={toggleInterest}>
                    {event.interested ? "Interested" : "I'm interested"}
                </button>
                <a className="button button-quiet" href={event.url} target="_blank" rel="noreferrer">
                    View on PIN<span className="visually-hidden"> (opens in a new tab)</span>
                </a>
            </div>

            {actionError && <p className="form-alert" role="alert">{actionError}</p>}

            {data.interested_people.length > 0 && (
                <p className="interested-people">
                    <span className="face-row">
                        {data.interested_people.map((person) => <Avatar key={person.id} person={person} size="sm" />)}
                    </span>
                    {event.interested_count} {event.interested_count === 1 ? "person is" : "people are"} interested
                </p>
            )}

            {/* pre-line in the CSS keeps the description's own line breaks */}
            {event.description && <p className="detail-description">{event.description}</p>}

        </article>
    );
}

export default EventDetail;
