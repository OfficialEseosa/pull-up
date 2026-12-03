import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router";
import api, { SERVER_URL, loginAddress } from "../api.js";
import Avatar from "./Avatar.jsx";
import Loader from "./Loader.jsx";

// the main sections of the site, shown in the top bar (and along the bottom on a phone)
const TABS = [
    // "also" is a second address that belongs to the tab: an event's own page still counts as Events
    { to: "/home", label: "Events", also: "/events" },
    { to: "/groups", label: "Groups" },
    { to: "/plans", label: "My plans" },
    { to: "/crews", label: "Crews" },
];

// The frame around every page you see after logging in: the top bar, the tabs, and the bell.
// App.jsx wraps the logged in pages in this, and <Outlet /> is where the current page appears.
function AppShell() {
    // user stays undefined while we're still asking the server, then becomes the user or null
    const [user, setUser] = useState(undefined);
    const [unread, setUnread] = useState(0);
    const location = useLocation();

    // ask the server who's logged in (it checks the session cookie)
    // useCallback keeps this the same function between renders, so pages can call it after
    // a profile change without re-triggering the effect below
    const refreshUser = useCallback(() => {
        api.get("/me")
            .then((response) => setUser(response.data.user))
            .catch(() => setUser(null));
    }, []);

    useEffect(() => {
        refreshUser();
    }, [refreshUser]);

    // Keep the bell's number fresh: check when the page changes, and every 30 seconds in between.
    // (it waits until we know someone is logged in, there's no bell to fill in before that)
    const loggedIn = Boolean(user);
    useEffect(() => {
        if (!loggedIn)
            return;
        function check() {
            api.get("/notifications/count")
                .then((response) => setUnread(response.data.unread))
                .catch(() => {}); // a failed check isn't worth showing an error for
        }
        check();
        const timer = setInterval(check, 30000);
        // stop the timer when the shell goes away, or it would keep running forever
        return () => clearInterval(timer);
    }, [location.pathname, loggedIn]);

    if (user === undefined)
        return <Loader />;
    // no session means not logged in, so back to the log in page
    if (user === null)
        // (loginAddress adds "?from=" with this page's address, so logging in brings them straight back)
        return <Navigate to={loginAddress()} replace />;

    return (
        <>
            {/* lets keyboard users jump past the navigation straight to the page */}
            <a className="skip-link" href="#main">Skip to content</a>
            <header className="topbar">
                <div className="topbar-inner">
                    <Link className="wordmark" to="/home">Pull Up<span className="dot">.</span></Link>
                    {/* NavLink adds class="active" to the tab for the page you're on.
                        Giving className a function lets us also light up Events on an event's own page. */}
                    <nav className="tabs" aria-label="Main">
                        {TABS.map((tab) => (
                            <NavLink
                                key={tab.to}
                                to={tab.to}
                                className={({ isActive }) => (isActive || (tab.also && location.pathname.startsWith(tab.also)) ? "active" : undefined)}
                            >
                                {tab.label}
                            </NavLink>
                        ))}
                    </nav>
                    <nav className="topbar-nav" aria-label="Account">
                        <NavLink className="bell" to="/notifications">
                            <span className="visually-hidden">Notifications</span>
                            {/* a small bell drawn as an svg, so there's no image file to load */}
                            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
                                <path d="M10 20a2 2 0 0 0 4 0" />
                            </svg>
                            {unread > 0 && <span className="bell-count">{unread > 9 ? "9+" : unread}<span className="visually-hidden"> unread</span></span>}
                        </NavLink>
                        <NavLink className="avatar-link" to="/profile">
                            <Avatar person={user} size="sm" />
                            <span className="avatar-link-name">{user.first_name}</span>
                        </NavLink>
                        {/* logging out is a server page, so this is a plain link to Express, not a router Link */}
                        <a className="topbar-logout" href={`${SERVER_URL}/logout`}>Log out</a>
                    </nav>
                </div>
            </header>
            <main className="page" id="main">
                {/* context hands the user (and the two refresh functions) to whichever page is showing */}
                <Outlet context={{ user, refreshUser, setUnread }} />
            </main>
        </>
    );
}

export default AppShell;
