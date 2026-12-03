import Loader from "../components/Loader.jsx";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import api from "../api.js";
import Avatar from "../components/Avatar.jsx";
import { Field } from "../components/Field.jsx";
import { errorMessage, useFetch } from "../useFetch.js";

// The Crews tab: your saved friend groups, invites waiting for you, and the forms to make or join one
function Crews() {
    const { data, error, reload } = useFetch("/crews");
    const navigate = useNavigate();
    const location = useLocation();
    const [name, setName] = useState("");
    const [code, setCode] = useState("");
    const [formError, setFormError] = useState("");

    async function createCrew(event) {
        event.preventDefault();
        setFormError("");
        try {
            const response = await api.post("/crews", { name });
            // straight to the new crew's page, where the join code is
            navigate(`/crews/${response.data.id}`);
        } catch (err) {
            setFormError(errorMessage(err));
        }
    }

    async function joinCrew(event) {
        event.preventDefault();
        setFormError("");
        try {
            const response = await api.post("/crews/join", { code });
            navigate(`/crews/${response.data.id}`);
        } catch (err) {
            setFormError(errorMessage(err));
        }
    }

    // say yes or no to an invite, then reload the lists
    async function answerInvite(crew, action) {
        try {
            await api.put(`/crews/${crew.id}/invite`, { action });
            reload();
        } catch (err) {
            setFormError(errorMessage(err));
        }
    }

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>Your crews didn't load.</strong> {error}</p>
                <button className="button button-quiet" type="button" onClick={reload}>Try again</button>
            </div>
        );
    if (!data)
        return <Loader />;

    return (
        <>
            {location.state?.message && <p className="flash" role="status">{location.state.message}</p>}
            <div className="page-head page-hero">
                <div>
                    <h1>Crews<span className="dot">.</span></h1>
                    <p className="page-lede">Your people, saved. Start a plan for a crew and everyone in it hears about it.</p>
                </div>
            </div>

            {data.invites.length > 0 && (
                <section className="detail-section">
                    <h2>Invites<span className="dot">.</span></h2>
                    <ul className="people-list">
                        {data.invites.map((crew) => (
                            <li key={crew.id}>
                                <div className="people-main">
                                    <strong>{crew.name}</strong>
                                    <p className="muted">{crew.owner_name} invited you. {crew.member_count} {crew.member_count === 1 ? "member" : "members"} so far.</p>
                                </div>
                                <div className="people-actions">
                                    <button className="button button-primary button-small" type="button" onClick={() => answerInvite(crew, "accept")}>Join</button>
                                    <button className="button button-quiet button-small" type="button" onClick={() => answerInvite(crew, "decline")}>No thanks</button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {data.crews.length === 0 && (
                <div className="notice notice-friendly">
                    <p><strong>No crews yet.</strong> Met some good people at a pull up? Put them in a crew so the next plan takes one tap.</p>
                </div>
            )}

            <div className="crew-grid">
                {data.crews.map((crew) => (
                    <article className="crew-card" key={crew.id}>
                        <h2><Link to={`/crews/${crew.id}`}>{crew.name}</Link></h2>
                        <p className="muted">{crew.member_count} {crew.member_count === 1 ? "member" : "members"}</p>
                        <div className="face-row">
                            {crew.members.slice(0, 7).map((member) => <Avatar key={member.id} person={member} size="sm" />)}
                        </div>
                    </article>
                ))}
            </div>

            {formError && <p className="form-alert" role="alert">{formError}</p>}

            {/* the two small forms sit side by side on a wide screen */}
            <div className="split">
                <form className="mini-form" onSubmit={createCrew}>
                    <h2>Start a crew</h2>
                    <Field label="Crew name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Thursday night people" maxLength="60" required />
                    <button className="button button-primary" type="submit">Create crew</button>
                </form>
                <form className="mini-form" onSubmit={joinCrew}>
                    <h2>Join with a code</h2>
                    <Field label="Join code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="K7PXQ2" maxLength="6" autoCapitalize="characters" autoComplete="off" required />
                    <button className="button button-quiet" type="submit">Join crew</button>
                </form>
            </div>
        </>
    );
}

export default Crews;
