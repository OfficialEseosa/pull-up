import { Link, useLocation } from "react-router";
import GroupCard from "../components/GroupCard.jsx";
import { EventSkeletons } from "../components/PinEvents.jsx";
import { dayLabel, isPast } from "../format.js";
import { useFetch } from "../useFetch.js";

// The My plans tab: every group you host, joined, or asked to join, sorted into piles
function MyPlans() {
    const { data, error, reload } = useFetch("/groups?scope=mine");
    const location = useLocation();

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>Your plans didn't load.</strong> {error}</p>
                <button className="button button-quiet" type="button" onClick={reload}>Try again</button>
            </div>
        );

    const groups = data?.groups || [];
    const upcoming = groups.filter((group) => !isPast(group));
    // groups you host where someone is waiting for an answer
    const needsYou = upcoming.filter((group) => group.pending_count > 0);
    const going = upcoming.filter((group) => group.my_status === "member" && group.pending_count === 0);
    const waiting = upcoming.filter((group) => group.my_status === "pending");
    // the ones that already happened, newest first (.reverse() flips the soonest-first order)
    const past = groups.filter((group) => isPast(group) && group.my_status === "member").reverse();

    return (
        <>
            {location.state?.message && <p className="flash" role="status">{location.state.message}</p>}
            <div className="page-head page-hero">
                <div>
                    <h1>My plans<span className="dot">.</span></h1>
                    <p className="page-lede">Where you're going, and who's going with you.</p>
                </div>
                <Link className="button button-primary button-small" to="/groups/new">Make a plan</Link>
            </div>

            {!data && <EventSkeletons />}

            {data && upcoming.length === 0 && (
                <div className="notice notice-friendly">
                    <p><strong>Nothing on the calendar yet.</strong> Find an event, join a group, and it'll show up here.</p>
                    <Link className="button button-quiet" to="/home">Browse events</Link>
                </div>
            )}

            {needsYou.length > 0 && (
                <section className="detail-section">
                    <h2>Waiting on you<span className="dot">.</span></h2>
                    <p className="muted">People asked to join these. Open one to answer.</p>
                    <div className="group-list">
                        {needsYou.map((group) => <GroupCard key={group.id} group={group} />)}
                    </div>
                </section>
            )}

            {going.length > 0 && (
                <section className="detail-section">
                    <h2>Coming up<span className="dot">.</span></h2>
                    <div className="group-list">
                        {going.map((group) => <GroupCard key={group.id} group={group} />)}
                    </div>
                </section>
            )}

            {waiting.length > 0 && (
                <section className="detail-section">
                    <h2>Requests you sent<span className="dot">.</span></h2>
                    <div className="group-list">
                        {waiting.map((group) => <GroupCard key={group.id} group={group} />)}
                    </div>
                </section>
            )}

            {past.length > 0 && (
                <section className="detail-section">
                    <h2>Where you've been<span className="dot">.</span></h2>
                    <ul className="plain-list">
                        {past.map((group) => (
                            <li key={group.id}>
                                <Link to={`/groups/${group.id}`}>{group.title}</Link>
                                <span className="muted">{dayLabel(group.starts_at)}, with {group.member_count - 1} {group.member_count === 2 ? "other" : "others"}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}

export default MyPlans;
