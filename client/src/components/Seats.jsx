import Avatar from "./Avatar.jsx";
import { MIN_GROUP_SIZE } from "../format.js";

const MOST_SHOWN = 8; // a 12 person group would crowd a card, so show 8 circles and "+4"

// The row of circles on every group: one face per member, then an empty circle per open seat.
// The empty seats a group still needs to reach 3 people are drawn in orange,
// so you can see at a glance how close it is to happening.
function Seats({ group }) {
    const members = group.members || [];
    const circles = [];

    for (let seat = 0; seat < Math.min(group.capacity, MOST_SHOWN); seat++) {
        if (seat < members.length)
            circles.push(<Avatar key={seat} person={members[seat]} size="sm" />);
        else
            circles.push(<span key={seat} className={seat < MIN_GROUP_SIZE ? "seat seat-needed" : "seat"} aria-hidden="true"></span>);
    }

    return (
        <div className="seats">
            {circles}
            {group.capacity > MOST_SHOWN && <span className="seats-more" aria-hidden="true">+{group.capacity - MOST_SHOWN}</span>}
            {/* the circles are decoration, this sentence is what a screen reader says instead */}
            <span className="visually-hidden">{group.member_count} of {group.capacity} spots taken</span>
        </div>
    );
}

export default Seats;
