import { Link, useLocation, useOutletContext } from "react-router";
import Panther from "../components/Panther.jsx";
import PinEvents from "../components/PinEvents.jsx";
import Seats from "../components/Seats.jsx";
import { countdown, isPast, whenLabel } from "../format.js";
import { useFetch } from "../useFetch.js";

// The dark card at the top of the home page for the next group you're going out with.
// On the day it counts down: "Meet at Unity Plaza in 40 min".
function NextPullUp({ group }) {
    const until = countdown(group.meet_at);

    return (
        <section className="next-up" aria-label="Your next pull up">
            <div>
                <p className="next-up-label">Your next pull up</p>
                <h2>{group.title}</h2>
                <p className="next-up-meet">
                    Meet at <strong>{group.meet_spot}</strong> {until || "now"}
                    <span className="next-up-when">{whenLabel(group.meet_at)}</span>
                </p>
            </div>
            <div className="next-up-side">
                <Seats group={group} />
                <Link className="button button-primary" to={`/groups/${group.id}`}>Open group</Link>
            </div>
        </section>
    );
}

// Home page: where you land after logging in
function Home() {
    // AppShell already asked the server who's logged in and passes the user down
    const { user } = useOutletContext();
    // the log in and sign up pages pass a success message along when they send you here
    const location = useLocation();
    const message = location.state?.message;

    // your own groups, to find the next one you're actually going to
    const { data } = useFetch("/groups?scope=mine");
    // the server sends them soonest first, so the first upcoming one you're a member of is "next"
    const next = data?.groups.find((group) => group.my_status === "member" && !isPast(group));

    return (
        <>
            {/* role="status" makes screen readers read the message without interrupting */}
            {message && <p className="flash" role="status">{message}</p>}

            {next
                // the visually hidden h1 keeps the page outline right for screen readers when the card replaces the big greeting
                ? <><h1 className="visually-hidden">Events</h1><NextPullUp group={next} /></>
                // no plans yet: the big blue welcome banner
                : (
                    <section className="hero">
                        <h1 className="home-title">Hey {user.first_name}, what are you pulling up to<span className="dot">?</span></h1>
                        <p className="hero-lede">Everything happening at Georgia State, straight from PIN. Pick one and find your group.</p>
                        <Panther className="hero-panther" />
                    </section>
                )}

            {/* a nudge for people with no profile picture yet */}
            {user.photo_v === 0 && (
                <p className="nudge">
                    You need a profile photo before you can join a group, so people can spot you at the meet up. <Link to="/profile">Add a photo</Link>
                </p>
            )}

            {/* the banner above already says this when there's no next pull up */}
            {next && <p className="home-lede">Everything happening at Georgia State, straight from PIN. Pick one and find your group.</p>}
            <PinEvents />
        </>
    );
}

export default Home;
