import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router";
import api, { SERVER_URL } from "../api.js";

// Home page: where you land after logging in
function Home() {
    // the log in page passes its success message along when it sends you here
    const location = useLocation();
    const message = location.state?.message;

    // user stays undefined while we're still asking the server, then becomes the user or null
    const [user, setUser] = useState(undefined);

    // ask the server who's logged in (it checks the session cookie)
    useEffect(() => {
        api.get("/me")
            .then((response) => setUser(response.data.user))
            .catch(() => setUser(null));
    }, []);

    if (user === undefined)
        return <p className="home-main">Loading...</p>;
    // no session means not logged in, so back to the log in page
    if (user === null)
        return <Navigate to="/login" replace />;

    return (
        <div className="home">
            <header className="home-header">
                <span className="home-logo">Pull Up<span className="dot">.</span></span>
                <nav className="home-nav">
                    {/* these are server pages, so plain links to Express instead of router Links */}
                    <a href={`${SERVER_URL}/profile`}>Profile</a>
                    <a className="logout-link" href={`${SERVER_URL}/logout`}>Log Out</a>
                </nav>
            </header>
            <main className="home-main">
                {message && <p className="home-message">{message}</p>}
                <h2>Welcome, {user.first_name}!</h2>
                <p>PIN events and custom plans will show up here soon.</p>
            </main>
        </div>
    );
}

export default Home;
