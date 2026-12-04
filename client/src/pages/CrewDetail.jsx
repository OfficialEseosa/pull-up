import Loader from "../components/Loader.jsx";
import { useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router";
import api from "../api.js";
import Avatar from "../components/Avatar.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { Field } from "../components/Field.jsx";
import { whenLabel } from "../format.js";
import { errorMessage, useFetch } from "../useFetch.js";

// One crew's page: the members, the join code, invites, and the crew's upcoming plans
function CrewDetail() {
    const { id } = useParams();
    const { user } = useOutletContext();
    const navigate = useNavigate();
    const { data, error, reload } = useFetch(`/crews/${id}`);
    // the people you've been in groups with, offered as quick invites
    const regulars = useFetch("/crews/regulars");

    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");   // the green "it worked" line
    const [formError, setFormError] = useState("");
    const [newName, setNewName] = useState(null); // null means the rename box is closed
    const [copied, setCopied] = useState(false);
    // the "are you sure?" pop-up that's open right now, or null when there isn't one
    const [ask, setAsk] = useState(null);

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>This crew didn't load.</strong> {error}</p>
                <Link className="button button-quiet" to="/crews">Back to crews</Link>
            </div>
        );
    if (!data)
        return <Loader />;

    const { crew, members, groups } = data;
    const memberIds = members.map((member) => member.id);
    // regulars who aren't in the crew (or invited) already
    const suggestions = (regulars.data?.people || []).filter((person) => !memberIds.includes(person.id));

    // runs a request, then shows either the success line or the error line
    // (it also answers true or false, so the caller knows whether it worked)
    async function run(request, successMessage) {
        setMessage("");
        setFormError("");
        try {
            await request();
            setMessage(successMessage);
            reload();
            return true;
        } catch (err) {
            setFormError(errorMessage(err));
            return false;
        }
    }

    async function inviteByEmail(event) {
        event.preventDefault();
        // only empty the box if the invite went through, so a typo can be fixed instead of retyped
        if (await run(() => api.post(`/crews/${id}/invite`, { school_email: email }), "Invite sent."))
            setEmail("");
    }

    async function rename(event) {
        event.preventDefault();
        if (await run(() => api.put(`/crews/${id}`, { name: newName }), "Renamed."))
            setNewName(null);
    }

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(crew.join_code);
            setCopied(true);
        } catch {
            // if the browser refuses to copy, nothing is lost: the code is right there on the page to read
        }
    }

    // the button only opens the "are you sure?" pop-up; leaveOrDelete runs if they say yes
    function askToLeaveOrDelete() {
        setAsk(crew.is_owner
            ? { title: "Delete this crew?", text: "It's deleted for everyone in it, and it can't be undone.", confirmLabel: "Delete crew", onConfirm: leaveOrDelete }
            : { title: "Leave this crew?", text: "You'll stop seeing its plans.", confirmLabel: "Leave crew", onConfirm: leaveOrDelete });
    }

    async function leaveOrDelete() {
        setAsk(null);
        try {
            if (crew.is_owner)
                await api.delete(`/crews/${id}`);
            else
                await api.delete(`/crews/${id}/members/${user.id}`);
            navigate("/crews", { state: { message: crew.is_owner ? "The crew was deleted." : "You left the crew." } });
        } catch (err) {
            setFormError(errorMessage(err));
        }
    }

    return (
        <article className="detail crew-detail">
            <Link className="back-link" to="/crews">All crews</Link>

            {newName === null ? (
                <div className="page-head">
                    <h1>{crew.name}<span className="dot">.</span></h1>
                    {crew.is_owner && <button className="link-button" type="button" onClick={() => setNewName(crew.name)}>Rename</button>}
                </div>
            ) : (
                <form className="inline-form" onSubmit={rename}>
                    <Field label="Crew name" value={newName} onChange={(event) => setNewName(event.target.value)} maxLength="60" required />
                    <button className="button button-primary button-small" type="submit">Save</button>
                    <button className="button button-quiet button-small" type="button" onClick={() => setNewName(null)}>Cancel</button>
                </form>
            )}

            {message && <p className="flash" role="status">{message}</p>}
            {formError && <p className="form-alert" role="alert">{formError}</p>}

            {/* someone who was invited but hasn't joined yet sees a way to answer instead of the code */}
            {crew.my_status === "invited" ? (
                <section className="action-box">
                    <p><strong>You're invited to this crew.</strong></p>
                    <button className="button button-primary" type="button" onClick={() => run(() => api.put(`/crews/${id}/invite`, { action: "accept" }), "You're in.")}>Join crew</button>
                </section>
            ) : (
                <section className="meet-panel" aria-label="Join code">
                    <p className="meet-label">Join code</p>
                    <p className="meet-spot code">{crew.join_code}</p>
                    <p className="meet-time">
                        Friends type this on the Crews page to join.
                        <button className="chip chip-on-dark" type="button" onClick={copyCode}>{copied ? "Copied" : "Copy code"}</button>
                    </p>
                </section>
            )}

            <section className="detail-section">
                <div className="section-head">
                    <h2>Plans<span className="dot">.</span></h2>
                    <Link className="button button-primary button-small" to={`/groups/new?crew=${crew.id}`}>Plan something</Link>
                </div>
                {groups.length === 0 && <p className="muted">No crew plans coming up. Start one and everyone here gets notified.</p>}
                <ul className="plain-list">
                    {groups.map((group) => (
                        <li key={group.id}>
                            <Link to={`/groups/${group.id}`}>{group.title}</Link>
                            <span className="muted">{whenLabel(group.starts_at)}, {group.member_count} going</span>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="detail-section">
                <h2>Members<span className="dot">.</span></h2>
                <ul className="people-list">
                    {members.map((member) => (
                        <li key={member.id}>
                            <Avatar person={member} />
                            <div className="people-main">
                                <Link to={`/people/${member.id}`}>{member.name}</Link>
                                {member.id === crew.owner_id && <span className="role">Owner</span>}
                                {member.status === "invited" && <span className="role">Invited</span>}
                            </div>
                            {crew.is_owner && member.id !== user.id && (
                                <button className="link-button" type="button" onClick={() => run(() => api.delete(`/crews/${id}/members/${member.id}`), "Removed.")}>Remove</button>
                            )}
                        </li>
                    ))}
                </ul>
            </section>

            {crew.my_status === "member" && (
                <section className="detail-section">
                    <h2>Invite people<span className="dot">.</span></h2>
                    {suggestions.length > 0 && (
                        <>
                            <p className="muted">People you've pulled up with before:</p>
                            <div className="chip-wrap">
                                {suggestions.map((person) => (
                                    <button key={person.id} className="chip chip-person" type="button" onClick={() => run(() => api.post(`/crews/${id}/invite`, { user_id: person.id }), `Invited ${person.name}.`)}>
                                        <Avatar person={person} size="xs" /> {person.name}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                    <form className="inline-form" onSubmit={inviteByEmail}>
                        <Field label="Invite by school email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="jdoe1@student.gsu.edu" autoCapitalize="none" required />
                        <button className="button button-quiet button-small" type="submit">Send invite</button>
                    </form>
                </section>
            )}

            <div className="button-row">
                <button className="button button-danger-quiet button-small" type="button" onClick={askToLeaveOrDelete}>
                    {crew.is_owner ? "Delete crew" : "Leave crew"}
                </button>
            </div>
            {ask && <ConfirmDialog {...ask} onCancel={() => setAsk(null)} />}
        </article>
    );
}

export default CrewDetail;
