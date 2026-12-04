import Loader from "../components/Loader.jsx";
import { useState } from "react";
import { Link, useOutletContext } from "react-router";
import api from "../api.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { timeAgo } from "../format.js";
import { errorMessage, useFetch } from "../useFetch.js";

// The admin page: reports from students, with the tools to deal with them
function Admin() {
    const { user } = useOutletContext();
    // passing null skips the request entirely for someone who isn't an admin
    const { data, error, reload } = useFetch(user.is_admin ? "/admin/overview" : null);
    const [actionError, setActionError] = useState("");
    // the "are you sure?" pop-up that's open right now, or null when there isn't one
    const [ask, setAsk] = useState(null);

    // the server refuses non-admins anyway, this just shows a friendlier page than an error
    if (!user.is_admin)
        return (
            <div className="notice">
                <p><strong>This page is for admins.</strong></p>
                <Link className="button button-quiet" to="/home">Back to events</Link>
            </div>
        );
    if (error)
        return <div className="notice" role="alert"><p><strong>The admin page didn't load.</strong> {error}</p></div>;
    if (!data)
        return <Loader />;

    const { counts, reports, banned } = data;

    async function run(request) {
        setActionError("");
        try {
            await request();
            reload();
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    function setBan(userId, name, shouldBan) {
        setAsk({
            title: shouldBan ? `Ban ${name}?` : `Let ${name} back in?`,
            text: shouldBan ? "They'll be logged out and the groups they host will be cancelled." : "They'll be able to log in again.",
            confirmLabel: shouldBan ? "Ban" : "Let them back in",
            onConfirm: () => {
                setAsk(null);
                run(() => api.put(`/admin/users/${userId}/ban`, { banned: shouldBan }));
            },
        });
    }

    return (
        <>
            <div className="page-head">
                <div>
                    <h1>Admin<span className="dot">.</span></h1>
                    <p className="page-lede">Reports from students, newest first.</p>
                </div>
            </div>

            {/* four numbers that sum up the site */}
            <dl className="stat-row admin-stats">
                <div><dt>Students</dt><dd>{counts.users}</dd></div>
                <div><dt>Groups</dt><dd>{counts.groups_made}</dd></div>
                <div><dt>Open reports</dt><dd>{counts.open_reports}</dd></div>
                <div><dt>Banned</dt><dd>{counts.banned}</dd></div>
            </dl>

            {actionError && <p className="form-alert" role="alert">{actionError}</p>}

            <section className="detail-section">
                <h2>Reports<span className="dot">.</span></h2>
                {reports.length === 0 && <p className="muted">No reports. Good sign.</p>}
                <ul className="report-list">
                    {reports.map((report) => (
                        <li key={report.id} className={report.status === "open" ? "report" : "report is-resolved"}>
                            <div className="report-top">
                                <span className={report.status === "open" ? "pill pill-forming" : "pill pill-full"}>{report.status === "open" ? "Open" : "Resolved"}</span>
                                <strong>{report.reason}</strong>
                                <span className="muted">{timeAgo(report.created_at)}</span>
                            </div>
                            <p>
                                <Link to={`/people/${report.reporter_id}`}>{report.reporter_name}</Link> reported{" "}
                                <Link to={`/people/${report.reported_id}`}>{report.reported_name}</Link>
                                <span className="muted"> ({report.reported_email}, {report.reports_against} {report.reports_against === 1 ? "report" : "reports"} total)</span>
                            </p>
                            {report.group_id && <p>In the group <Link to={`/groups/${report.group_id}`}>{report.group_title}</Link></p>}
                            {report.details && <p className="request-note">"{report.details}"</p>}
                            <div className="button-row">
                                {report.status === "open"
                                    ? <button className="button button-quiet button-small" type="button" onClick={() => run(() => api.put(`/admin/reports/${report.id}`, { status: "resolved" }))}>Mark resolved</button>
                                    : <button className="button button-quiet button-small" type="button" onClick={() => run(() => api.put(`/admin/reports/${report.id}`, { status: "open" }))}>Reopen</button>}
                                {report.reported_is_banned
                                    ? <span className="muted">Already banned</span>
                                    : <button className="button button-danger-quiet button-small" type="button" onClick={() => setBan(report.reported_id, report.reported_name, true)}>Ban {report.reported_name}</button>}
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="detail-section">
                <h2>Banned accounts<span className="dot">.</span></h2>
                {banned.length === 0 && <p className="muted">Nobody is banned.</p>}
                <ul className="people-list">
                    {banned.map((person) => (
                        <li key={person.id}>
                            <div className="people-main">
                                <strong>{person.name}</strong>
                                <p className="muted">{person.school_email}</p>
                            </div>
                            <button className="button button-quiet button-small" type="button" onClick={() => setBan(person.id, person.name, false)}>Unban</button>
                        </li>
                    ))}
                </ul>
            </section>
            {ask && <ConfirmDialog {...ask} onCancel={() => setAsk(null)} />}
        </>
    );
}

export default Admin;
