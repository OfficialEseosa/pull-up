import { Link } from "react-router";
import Seats from "./Seats.jsx";
import { dayLabel, groupStatus, timeLabel } from "../format.js";

// The colored label that says where a group stands: "Needs 2 more", "It's on", or "Full"
export function StatusPill({ group }) {
    const status = groupStatus(group);
    return (
        <span className={"pill pill-" + status.kind}>
            {/* the dot only shows on "It's on", the same orange dot as the logo */}
            {status.kind === "on" && <span className="pill-dot" aria-hidden="true"></span>}
            {status.label}
        </span>
    );
}

// One group in a list. The whole card is a link to the group's page.
// showTitle is turned off on an event's own page, where every group is for the same event.
function GroupCard({ group, showTitle = true }) {
    const date = new Date(group.starts_at);

    return (
        <article className="group-card">
            {/* a little calendar page: the month on top, the day number under it */}
            <div className="date-block" aria-hidden="true">
                <span>{date.toLocaleDateString("en-US", { month: "short" })}</span>
                <strong>{date.getDate()}</strong>
            </div>
            <div className="group-card-body">
                <div className="group-card-top">
                    <StatusPill group={group} />
                    {group.crew_name && <span className="pill pill-crew">{group.crew_name} only</span>}
                    {group.my_status === "member" && <span className="pill pill-mine">{group.is_host ? "You're hosting" : "You're in"}</span>}
                    {group.my_status === "pending" && <span className="pill pill-mine">Request sent</span>}
                </div>
                <h3 className="group-card-title">
                    {/* the link's ::after in index.css stretches over the whole card, so clicking anywhere opens it */}
                    <Link to={`/groups/${group.id}`}>
                        {/* split(" ")[0] takes the first word of "Maya O.", so this reads "Maya's group" */}
                        {showTitle ? group.title : `${group.host_name.split(" ")[0]}'s group`}
                    </Link>
                </h3>
                <p className="group-card-meet">
                    Meet at <strong>{group.meet_spot}</strong>, {dayLabel(group.meet_at)} at {timeLabel(group.meet_at)}
                </p>
                <div className="group-card-bottom">
                    <Seats group={group} />
                    <p className="group-card-host">
                        {showTitle && <>Hosted by {group.host_name}</>}
                        {group.vibe && <span className="tag tag-vibe">{group.vibe}</span>}
                    </p>
                </div>
            </div>
        </article>
    );
}

export default GroupCard;
