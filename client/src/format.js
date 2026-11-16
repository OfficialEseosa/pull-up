// Small helpers for showing dates and group status the same way on every page.

const ONE_MINUTE_MS = 1000 * 60;
const ONE_HOUR_MS = ONE_MINUTE_MS * 60;
export const ONE_DAY_MS = ONE_HOUR_MS * 24;

const TIME_FORMAT = { hour: "numeric", minute: "2-digit" };
const DAY_FORMAT = { weekday: "short", month: "short", day: "numeric" };

// midnight at the start of the given day, used to compare days without the time getting in the way
export function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// "3:30 PM"
export function timeLabel(value) {
    return new Date(value).toLocaleTimeString("en-US", TIME_FORMAT);
}

// "Today", "Tomorrow", or "Wed, Dec 2"
export function dayLabel(value) {
    const date = new Date(value);
    const daysAway = Math.round((startOfDay(date) - startOfDay(new Date())) / ONE_DAY_MS);
    if (daysAway === 0)
        return "Today";
    if (daysAway === 1)
        return "Tomorrow";
    if (daysAway === -1)
        return "Yesterday";
    return date.toLocaleDateString("en-US", DAY_FORMAT);
}

// "Today at 3:30 PM" or "Wed, Dec 2 at 3:30 PM"
export function whenLabel(value) {
    return `${dayLabel(value)} at ${timeLabel(value)}`;
}

// The time line on an event card: "6:00 PM to 8:00 PM", or "Until 8:00 PM" once it has started.
// The day is already in the heading above the card, so this is mostly just times.
export function eventTimeText(event, now) {
    const start = new Date(event.starts_at);
    const end = new Date(event.ends_at);
    const endsSameDay = startOfDay(start).getTime() === startOfDay(end).getTime();
    const endText = endsSameDay ? timeLabel(end) : dayLabel(end);

    if (start <= now) // already started
        return `Until ${endText}`;
    return `${timeLabel(start)} to ${endText}`;
}

// How far away a time is, in words: "in 40 min", "in 3 hours", "in 2 days".
// Returns "" once the time has passed.
export function countdown(value) {
    const ms = new Date(value) - new Date();
    if (ms <= 0)
        return "";
    if (ms < ONE_HOUR_MS)
        return `in ${Math.max(1, Math.round(ms / ONE_MINUTE_MS))} min`;
    if (ms < ONE_DAY_MS) {
        const hours = Math.round(ms / ONE_HOUR_MS);
        return `in ${hours} ${hours === 1 ? "hour" : "hours"}`;
    }
    const days = Math.round(ms / ONE_DAY_MS);
    return `in ${days} ${days === 1 ? "day" : "days"}`;
}

// How long ago something happened: "just now", "5 min ago", "3 hr ago", or the date
export function timeAgo(value) {
    const ms = new Date() - new Date(value);
    if (ms < ONE_MINUTE_MS)
        return "just now";
    if (ms < ONE_HOUR_MS)
        return `${Math.floor(ms / ONE_MINUTE_MS)} min ago`;
    if (ms < ONE_DAY_MS)
        return `${Math.floor(ms / ONE_HOUR_MS)} hr ago`;
    return dayLabel(value);
}

// A <input type="datetime-local"> wants its value as "2026-12-02T15:30" in local time.
// toISOString() can't be used for that because it switches to GMT, so build the text by hand.
export function toInputValue(value) {
    const date = new Date(value);
    const two = (number) => String(number).padStart(2, "0"); // 5 becomes "05"
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

// A group needs 3 people before it's officially happening.
export const MIN_GROUP_SIZE = 3;

// The label on a group: is it still forming, is it on, or is it full?
// kind is used as a CSS class so each state gets its own color.
export function groupStatus(group) {
    if (group.member_count >= group.capacity)
        return { kind: "full", label: "Full" };
    if (group.member_count >= MIN_GROUP_SIZE)
        return { kind: "on", label: "It's on" };
    const needed = MIN_GROUP_SIZE - group.member_count;
    return { kind: "forming", label: `Needs ${needed} more` };
}

// true once the plan a group is going to has ended
// (custom plans have no end time, so they count as over 3 hours after they start)
export function isPast(group) {
    const end = group.ends_at ? new Date(group.ends_at) : new Date(new Date(group.starts_at).getTime() + 3 * ONE_HOUR_MS);
    return end < new Date();
}

// The sentence on a profile about how reliable someone is, built from their check-ins at past meet ups.
// stats is { went, checked_in } from the server.
export function showUpLine(stats) {
    if (stats.went === 0)
        return "No pull ups yet. Everybody starts somewhere.";
    const times = stats.went === 1 ? "1 pull up" : `${stats.went} pull ups`;
    return `${times} so far, checked in at ${stats.checked_in} of ${stats.went}.`;
}

// PIN's location is sometimes a meeting link; nobody wants to read a URL on a card
export function placeText(location) {
    if (!location)
        return "";
    if (/^https?:\/\//i.test(location) || /^online$/i.test(location))
        return "Online";
    return location;
}
