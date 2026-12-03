import { useState } from "react";
import { Link } from "react-router";
import GroupCard from "../components/GroupCard.jsx";
import { EventSkeletons } from "../components/PinEvents.jsx";
import { MIN_GROUP_SIZE } from "../format.js";
import { useFetch } from "../useFetch.js";

// the choices in the filter row
const FILTERS = [
    { value: "all", label: "All groups" },
    { value: "open", label: "Open seats" },
    { value: "forming", label: "Needs people" },
    { value: "pin", label: "PIN events" },
    { value: "custom", label: "Student plans" },
];

// The Groups tab: every upcoming group you can join, for PIN events and for plans students made up
function Groups() {
    const { data, error, reload } = useFetch("/groups");
    const [filter, setFilter] = useState("all");

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>The groups didn't load.</strong> {error}</p>
                <button className="button button-quiet" type="button" onClick={reload}>Try again</button>
            </div>
        );

    const groups = (data?.groups || []).filter((group) => {
        if (filter === "open")
            return group.member_count < group.capacity;
        if (filter === "forming")
            return group.member_count < MIN_GROUP_SIZE;
        if (filter === "pin")
            return group.event_id !== null;
        if (filter === "custom")
            return group.event_id === null;
        return true;
    });

    return (
        <>
            <div className="page-head page-hero">
                <div>
                    <h1>Groups<span className="dot">.</span></h1>
                    <p className="page-lede">Join one that's forming, or make a plan of your own and see who's down.</p>
                </div>
                <Link className="button button-primary button-small" to="/groups/new">Make a plan</Link>
            </div>

            <div className="chip-row" role="group" aria-label="Filter groups">
                {FILTERS.map((option) => (
                    <button key={option.value} type="button" className="chip" aria-pressed={filter === option.value} onClick={() => setFilter(option.value)}>
                        {option.label}
                    </button>
                ))}
            </div>

            {!data && <EventSkeletons />}

            {data && groups.length === 0 && (
                <div className="notice notice-friendly">
                    {filter === "all"
                        ? <p><strong>No groups yet.</strong> Somebody has to go first. Pick an event or make your own plan.</p>
                        : <p><strong>No groups match that filter.</strong></p>}
                    {filter === "all"
                        ? <Link className="button button-quiet" to="/home">Browse events</Link>
                        : <button className="button button-quiet" type="button" onClick={() => setFilter("all")}>Show all groups</button>}
                </div>
            )}

            <div className="group-list">
                {groups.map((group) => <GroupCard key={group.id} group={group} />)}
            </div>
        </>
    );
}

export default Groups;
