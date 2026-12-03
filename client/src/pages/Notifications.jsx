import Loader from "../components/Loader.jsx";
import { useEffect } from "react";
import { Link, useOutletContext } from "react-router";
import api from "../api.js";
import { timeAgo } from "../format.js";
import { useFetch } from "../useFetch.js";

// The page behind the bell: everything that's happened with your groups and crews
function Notifications() {
    const { data, error, reload } = useFetch("/notifications");
    // setUnread comes from AppShell, it's the number on the bell
    const { setUnread } = useOutletContext();

    // Opening this page counts as reading everything, so tell the server and clear the bell.
    // It waits until the list has loaded, so the list can still show which ones were new.
    const hasLoaded = data !== undefined;
    useEffect(() => {
        if (!hasLoaded)
            return;
        api.put("/notifications/read")
            .then(() => setUnread(0))
            .catch(() => {});
    }, [hasLoaded, setUnread]);

    // both of these reload the list afterward, so if a delete didn't go through the list just shows what's really there
    async function removeOne(notification) {
        await api.delete(`/notifications/${notification.id}`).catch(() => {});
        reload();
    }

    async function clearAll() {
        await api.delete("/notifications").catch(() => {});
        reload();
    }

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>Your notifications didn't load.</strong> {error}</p>
                <button className="button button-quiet" type="button" onClick={reload}>Try again</button>
            </div>
        );
    if (!data)
        return <Loader />;

    const notifications = data.notifications;

    return (
        <>
            <div className="page-head">
                <h1>Notifications<span className="dot">.</span></h1>
                {notifications.length > 0 && <button className="link-button" type="button" onClick={clearAll}>Clear all</button>}
            </div>

            {notifications.length === 0 && (
                <div className="notice notice-quiet">
                    {/* a little bell drawing, just for looks */}
                    <span className="quiet-bell" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 8h-17C3.5 16 6 15 6 9zM10 20.5a2.2 2.2 0 0 0 4 0" />
                        </svg>
                    </span>
                    <p><strong>All quiet.</strong> When someone asks to join your group, approves you, or changes a plan, it shows up here.</p>
                    <Link className="button button-quiet" to="/home">Browse events</Link>
                </div>
            )}

            <ul className="notification-list">
                {notifications.map((notification) => (
                    <li key={notification.id} className={notification.is_read ? "notification" : "notification is-new"}>
                        <div>
                            {/* most notifications open a page; the few without a link are just text */}
                            {notification.link
                                ? <Link to={notification.link}>{notification.body}</Link>
                                : <p>{notification.body}</p>}
                            <p className="muted">{timeAgo(notification.created_at)}</p>
                        </div>
                        <button className="link-button" type="button" onClick={() => removeOne(notification)}>
                            Dismiss<span className="visually-hidden">: {notification.body}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );
}

export default Notifications;
