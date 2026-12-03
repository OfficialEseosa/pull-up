import Loader from "../components/Loader.jsx";
import { useState } from "react";
import { Link, useLocation, useNavigate, useOutletContext } from "react-router";
import api, { SERVER_URL } from "../api.js";
import Avatar from "../components/Avatar.jsx";
import { BigField, Field, PasswordField } from "../components/Field.jsx";
import { CLASS_YEARS } from "../constants.js";
import { showUpLine } from "../format.js";
import { shrinkPhoto } from "../photo.js";
import { errorMessage, useFetch } from "../useFetch.js";

// The form for your name, photo, and the things other students see about you.
// It's its own component so its boxes can start out filled with the profile the page loaded.
function ProfileForm({ profile, onSaved }) {
    const [form, setForm] = useState({
        first_name: profile.first_name,
        last_name: profile.last_name,
        major: profile.major || "",
        class_year: profile.class_year || "",
        bio: profile.bio || "",
        phone_number: profile.phone_number || "",
    });
    // newPhoto is undefined until they pick or remove a photo: a string is the new picture, null means "remove it"
    const [newPhoto, setNewPhoto] = useState(undefined);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm({ ...form, [name]: value });
    }

    // runs when they pick a file: shrink it right away so the preview shows what will be saved
    async function handlePhoto(event) {
        const file = event.target.files[0];
        if (!file)
            return;
        setError("");
        try {
            setNewPhoto(await shrinkPhoto(file));
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (sending)
            return;
        setMessage("");
        setError("");
        setSending(true);
        try {
            // photo is only included when it changed (undefined is left out of the JSON)
            await api.put("/me/profile", { ...form, photo: newPhoto });
            setNewPhoto(undefined);
            setMessage("Profile saved.");
            onSaved();
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setSending(false);
        }
    }

    return (
        <form className="form-section" onSubmit={handleSubmit} noValidate>
            <div className="photo-row">
                {/* show the photo they just picked, or the saved one, or their initial */}
                {typeof newPhoto === "string"
                    ? <img className="avatar avatar-xl" src={newPhoto} alt="Your new profile photo" />
                    : <Avatar person={newPhoto === null ? { ...profile, photo_v: 0 } : profile} size="xl" />}
                <div>
                    {/* the real file input is hidden; clicking this label opens the file picker for it */}
                    <label className="button button-quiet button-small">
                        {profile.photo_v > 0 || newPhoto ? "Change photo" : "Add a photo"}
                        <input className="visually-hidden" type="file" accept="image/*" onChange={handlePhoto} />
                    </label>
                    {(typeof newPhoto === "string" || (profile.photo_v > 0 && newPhoto !== null)) && (
                        <button className="link-button" type="button" onClick={() => setNewPhoto(null)}>Remove</button>
                    )}
                    <p className="field-hint">You need a photo to join a group. A clear one of your face helps your group find you at the meet up.</p>
                </div>
            </div>

            {message && <p className="flash" role="status">{message}</p>}
            {error && <p className="form-alert" role="alert">{error}</p>}

            <div className="field-row">
                <Field label="First name" name="first_name" value={form.first_name} onChange={handleChange} autoComplete="given-name" required />
                <Field label="Last name" name="last_name" value={form.last_name} onChange={handleChange} autoComplete="family-name" hint="Others only see your last initial." required />
            </div>
            <div className="field-row">
                <Field label="Major" name="major" value={form.major} onChange={handleChange} maxLength="100" optional />
                <BigField label="Year" control="select" name="class_year" value={form.class_year} onChange={handleChange} optional>
                    <option value="">Not saying</option>
                    {CLASS_YEARS.map((year) => <option key={year}>{year}</option>)}
                </BigField>
            </div>
            <BigField
                label="About you"
                control="textarea"
                name="bio"
                value={form.bio}
                onChange={handleChange}
                rows="3"
                maxLength="280"
                optional
                hint="A line or two. What do you like doing, what are you hoping to find?"
            />
            <Field label="Phone number" type="tel" name="phone_number" value={form.phone_number} onChange={handleChange} autoComplete="tel" hint="Never shown to other students." optional />
            <div className="form-actions">
                <button className="button button-primary" type="submit" aria-disabled={sending}>{sending ? "Saving..." : "Save profile"}</button>
            </div>
        </form>
    );
}

// The small form for changing your password
function PasswordForm() {
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        setMessage("");
        setError("");
        try {
            await api.put("/me/password", { current_password: current, new_password: next });
            setCurrent("");
            setNext("");
            setMessage("Password changed.");
        } catch (err) {
            setError(errorMessage(err));
        }
    }

    return (
        <form className="form-section" onSubmit={handleSubmit} noValidate>
            {message && <p className="flash" role="status">{message}</p>}
            {error && <p className="form-alert" role="alert">{error}</p>}
            <div className="field-row">
                <PasswordField label="Current password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" required />
                <PasswordField label="New password" value={next} onChange={(event) => setNext(event.target.value)} autoComplete="new-password" hint="At least 8 characters." required />
            </div>
            <div className="form-actions">
                <button className="button button-quiet" type="submit">Change password</button>
            </div>
        </form>
    );
}

// Your own profile page: edit what others see, change your password, manage blocks, and account stuff
function Profile() {
    const { refreshUser } = useOutletContext();
    const navigate = useNavigate();
    // someone sent here to add a photo arrives with the page they came from, so they can go back to it
    const backTo = useLocation().state?.from;
    const { data, error, reload } = useFetch("/me/profile");
    const blocked = useFetch("/people/blocked");
    const [deletePassword, setDeletePassword] = useState(null); // null means the delete box is closed
    const [deleteError, setDeleteError] = useState("");

    if (error)
        return <div className="notice" role="alert"><p><strong>Your profile didn't load.</strong> {error}</p></div>;
    if (!data)
        return <Loader />;

    const { profile, stats } = data;

    // after a save, reload this page's data and the top bar's (the name or photo may have changed)
    function handleSaved() {
        reload();
        refreshUser();
    }

    async function unblock(person) {
        try {
            await api.delete(`/people/${person.id}/block`);
        } catch {
            // if it didn't go through, the reload below just shows them still on the list
        }
        blocked.reload();
    }

    async function deleteAccount(event) {
        event.preventDefault();
        setDeleteError("");
        try {
            // axios sends a body with DELETE through the "data" option
            await api.delete("/me", { data: { password: deletePassword } });
            navigate("/", { replace: true });
        } catch (err) {
            setDeleteError(errorMessage(err));
        }
    }

    return (
        <div className="form-page">
            <div className="page-head">
                <div>
                    <h1>Your profile<span className="dot">.</span></h1>
                    <p className="page-lede">{showUpLine(stats)}</p>
                </div>
                <Link className="button button-quiet button-small" to={`/people/${profile.id}`}>See how others see you</Link>
            </div>

            {backTo && profile.photo_v > 0 && (
                <p className="flash" role="status">Your photo is set. <Link to={backTo}>Back to where you were</Link></p>
            )}

            <ProfileForm profile={profile} onSaved={handleSaved} />

            <section className="detail-section">
                <h2>Password<span className="dot">.</span></h2>
                <PasswordForm />
            </section>

            <section className="detail-section">
                <h2>Blocked people<span className="dot">.</span></h2>
                {blocked.data?.people.length === 0 && <p className="muted">You haven't blocked anyone. You can block someone from their profile.</p>}
                <ul className="people-list">
                    {(blocked.data?.people || []).map((person) => (
                        <li key={person.id}>
                            <Avatar person={person} />
                            <div className="people-main">{person.name}</div>
                            <button className="link-button" type="button" onClick={() => unblock(person)}>Unblock</button>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="detail-section">
                <h2>Account<span className="dot">.</span></h2>
                <p className="muted">Signed in as {profile.school_email}</p>
                <div className="button-row">
                    {/* these two are server pages, so plain links to Express instead of router Links */}
                    <a className="button button-quiet button-small" href={`${SERVER_URL}/logout`}>Log out</a>
                    <a className="button button-quiet button-small" href={`${SERVER_URL}/profile`}>Session page</a>
                    {Boolean(profile.is_admin) && <Link className="button button-quiet button-small" to="/admin">Admin</Link>}
                    {deletePassword === null && (
                        <button className="button button-danger-quiet button-small" type="button" onClick={() => setDeletePassword("")}>Delete account</button>
                    )}
                </div>

                {deletePassword !== null && (
                    <form className="action-box" onSubmit={deleteAccount}>
                        <p><strong>Delete your account for good?</strong> Your groups, crews, and messages go with it, and it can't be undone.</p>
                        {deleteError && <p className="form-alert" role="alert">{deleteError}</p>}
                        <PasswordField label="Type your password to confirm" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} autoComplete="current-password" required />
                        <div className="button-row">
                            <button className="button button-danger button-small" type="submit">Delete my account</button>
                            <button className="button button-quiet button-small" type="button" onClick={() => setDeletePassword(null)}>Keep it</button>
                        </div>
                    </form>
                )}
            </section>
        </div>
    );
}

export default Profile;
