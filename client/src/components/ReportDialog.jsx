import { useEffect, useRef, useState } from "react";
import api from "../api.js";
import { BigField } from "./Field.jsx";
import { REPORT_REASONS } from "../constants.js";
import { errorMessage } from "../useFetch.js";

// The pop-up form for reporting someone to the admins.
// person is who the report is about, groupId is the group it happened in (if any),
// and onClose is called when the pop-up should go away.
function ReportDialog({ person, groupId, onClose }) {
    // a ref is a way to reach the real <dialog> element so we can call its showModal()
    const dialogRef = useRef(null);
    const [reason, setReason] = useState("");
    const [details, setDetails] = useState("");
    const [error, setError] = useState("");
    const [sent, setSent] = useState(false);

    // showModal() is the browser's built-in way to open a <dialog>:
    // it dims the page behind it, keeps Tab inside it, and closes on the Esc key
    useEffect(() => {
        dialogRef.current.showModal();
    }, []);

    async function handleSubmit(event) {
        event.preventDefault();
        if (!reason)
            return setError("Pick a reason.");
        try {
            await api.post("/reports", { user_id: person.id, group_id: groupId, reason, details });
            setSent(true);
        } catch (err) {
            setError(errorMessage(err));
        }
    }

    return (
        // onClose here fires when the dialog is closed with Esc, so our state stays in step
        <dialog className="dialog" ref={dialogRef} onClose={onClose}>
            {sent ? (
                <div className="dialog-body">
                    <h2>Report sent<span className="dot">.</span></h2>
                    <p>Thanks for telling us. An admin will look at it, and {person.name} won't be told who reported them.</p>
                    <p>If you ever feel unsafe on campus, call GSU Police or 911 right away.</p>
                    <div className="dialog-actions">
                        <button className="button button-quiet" type="button" onClick={onClose}>Close</button>
                    </div>
                </div>
            ) : (
                <form className="dialog-body" onSubmit={handleSubmit}>
                    <h2>Report {person.name}</h2>
                    <p>Only the admins see this.</p>
                    {error && <p className="form-alert" role="alert">{error}</p>}
                    <BigField label="What happened?" control="select" value={reason} onChange={(event) => setReason(event.target.value)}>
                        <option value="">Pick a reason</option>
                        {REPORT_REASONS.map((name) => <option key={name}>{name}</option>)}
                    </BigField>
                    <BigField
                        label="Anything else we should know?"
                        control="textarea"
                        optional
                        rows="3"
                        maxLength="500"
                        value={details}
                        onChange={(event) => setDetails(event.target.value)}
                    />
                    <div className="dialog-actions">
                        <button className="button button-quiet" type="button" onClick={onClose}>Cancel</button>
                        <button className="button button-danger" type="submit">Send report</button>
                    </div>
                </form>
            )}
        </dialog>
    );
}

export default ReportDialog;
