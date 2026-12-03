import Loader from "../components/Loader.jsx";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import api from "../api.js";
import Avatar from "../components/Avatar.jsx";
import ReportDialog from "../components/ReportDialog.jsx";
import { showUpLine, whenLabel } from "../format.js";
import { errorMessage, useFetch } from "../useFetch.js";

// Another student's profile, with the block and report buttons
function Person() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data, error, reload } = useFetch(`/people/${id}`);
    const [reporting, setReporting] = useState(false);
    const [actionError, setActionError] = useState("");

    if (error)
        return (
            <div className="notice" role="alert">
                <p><strong>This profile didn't load.</strong> {error}</p>
                {/* navigate(-1) goes back one page, like the browser's back button */}
                <button className="button button-quiet" type="button" onClick={() => navigate(-1)}>Go back</button>
            </div>
        );
    if (!data)
        return <Loader />;

    const { person, stats, groups } = data;

    async function toggleBlock() {
        setActionError("");
        try {
            if (person.blocked_by_me) {
                await api.delete(`/people/${id}/block`);
            } else {
                if (!window.confirm(`Block ${person.name}? You won't see each other's groups, and they won't be told.`))
                    return;
                await api.post(`/people/${id}/block`);
            }
            reload();
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    return (
        <article className="detail">
            <button className="back-link" type="button" onClick={() => navigate(-1)}>Back</button>

            <header className="person-head">
                <Avatar person={person} size="xl" />
                <div>
                    <h1>{person.name}</h1>
                    {/* filter(Boolean) drops whichever of the two is empty, so there's never a stray comma */}
                    <p className="detail-host">{[person.class_year, person.major].filter(Boolean).join(", ") || "Georgia State student"}</p>
                    <p className="muted">{showUpLine(stats)}</p>
                </div>
            </header>

            {person.bio && <p className="detail-description">{person.bio}</p>}
            {actionError && <p className="form-alert" role="alert">{actionError}</p>}

            {groups.length > 0 && (
                <section className="detail-section">
                    <h2>Hosting<span className="dot">.</span></h2>
                    <ul className="plain-list">
                        {groups.map((group) => (
                            <li key={group.id}>
                                <Link to={`/groups/${group.id}`}>{group.title}</Link>
                                <span className="muted">{whenLabel(group.starts_at)}, {group.member_count} going</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {data.is_me ? (
                <div className="button-row">
                    <Link className="button button-quiet button-small" to="/profile">Edit your profile</Link>
                </div>
            ) : (
                <div className="button-row">
                    <button className="button button-quiet button-small" type="button" onClick={toggleBlock}>
                        {person.blocked_by_me ? "Unblock" : "Block"}
                    </button>
                    <button className="button button-danger-quiet button-small" type="button" onClick={() => setReporting(true)}>Report</button>
                </div>
            )}

            {reporting && <ReportDialog person={person} groupId={null} onClose={() => setReporting(false)} />}
        </article>
    );
}

export default Person;
