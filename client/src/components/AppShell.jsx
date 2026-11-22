import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router";
import api, { loginAddress } from "../api.js";
import Avatar from "./Avatar.jsx";

// the main sections of the site, shown in the top bar (and along the bottom on a phone)
const TABS = [
    // "also" is a second address that belongs to the tab: an event's own page still counts as Events
    { to: "/home", label: "Events", also: "/events" },
    { to: "/groups", label: "Groups" },
    { to: "/plans", label: "My plans" },
    { to: "/crews", label: "Crews" },
];

// The frame around every page you see after logging in: the top bar and the tabs.
// App.jsx wraps the logged in pages in this, and <Outlet /> is where the current page appears.
function AppShell() {
    // user stays undefined while we're still asking the server, then becomes the user or null
    const [user, setUser] = useState(undefined);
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

    if (user === undefined)
        return <p className="page-loading">Loading...</p>;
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
                        <NavLink className="avatar-link" to="/profile">
                            <Avatar person={user} size="sm" />
                            <span className="avatar-link-name">{user.first_name}</span>
                        </NavLink>
                    </nav>
                </div>
            </header>
            <main className="page" id="main">
                {/* context hands the user (and the refresh function) to whichever page is showing */}
                <Outlet context={{ user, refreshUser }} />
            </main>
        </>
    );
}

export default AppShell;
