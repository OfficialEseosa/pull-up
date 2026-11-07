import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import api from "../api.js";
import AuthLayout from "../components/AuthLayout.jsx";
import { Field, PasswordField } from "../components/Field.jsx";

// Log in page
function LogIn() {
    // what's typed in the two boxes, kept in state so a failed log in doesn't wipe them
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    // error is the server's message, sending is true while we wait for the server
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);
    const navigate = useNavigate();
    // if they were sent here from another page (a shared group link, say), that page's address is in "?from="
    const [searchParams] = useSearchParams();
    const from = searchParams.get("from");
    // only go back to an address on this site: it has to start with one slash, not two
    // (two slashes would be a link to some other website, which a sneaky link could try)
    const safeFrom = from && from.startsWith("/") && !from.startsWith("//") ? from : null;

    async function handleSubmit(event) {
        // keep the page from reloading
        event.preventDefault();
        // ignore extra clicks while the first request is still out
        if (sending)
            return;
        setError("");
        setSending(true);

        try {
            // the server starts a session here and the browser keeps the cookie it sends back
            const response = await api.post("/login", { username: username.trim(), password });
            // go back to the page they wanted, or to the home page with the "logged in successfully" message
            if (safeFrom)
                navigate(safeFrom, { replace: true });
            else
                navigate("/home", { state: { message: response.data.message } });
        } catch (err) {
            setError(err.response?.data?.message || "Couldn't reach the server. Is it running?");
            setSending(false);
        }
    }

    return (
        <AuthLayout>
            {/* noValidate turns off the browser's own popups so our messages are the only ones */}
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <h2>Log in</h2>
                <p className="auth-switch">New here? <Link to="/">Create an account</Link></p>

                {/* role="alert" makes screen readers read the message as soon as it appears */}
                {error && <p className="form-alert" role="alert">{error} Check your email and password and try again.</p>}

                {/* there's no username column, so your school email is your username */}
                <Field
                    label="School email"
                    type="email"
                    name="username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="jdoe1@student.gsu.edu"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck="false"
                    required
                />
                <PasswordField
                    label="Password"
                    name="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                />
                <button className="button button-primary" type="submit" aria-disabled={sending}>
                    {sending ? "Logging in..." : "Log in"}
                </button>
            </form>
        </AuthLayout>
    );
}

export default LogIn;
