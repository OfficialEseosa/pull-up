import { useEffect, useRef } from "react";

// The "are you sure?" pop-up, used before anything that can't be undone (cancel a group, leave, block).
// It's our own instead of the browser's window.confirm, so it matches the rest of the site.
// title is the question, text is the small print under it, confirmLabel is what the red button says,
// onConfirm runs if they go ahead, and onCancel runs if they back out.
function ConfirmDialog({ title, text, confirmLabel, onConfirm, onCancel }) {
    // a ref is a way to reach the real <dialog> element so we can call its showModal()
    const dialogRef = useRef(null);

    // showModal() dims the page behind the pop-up, keeps Tab inside it, and closes it on the Esc key
    useEffect(() => {
        dialogRef.current.showModal();
    }, []);

    return (
        // onClose fires when the pop-up is closed with Esc, which counts as backing out
        <dialog className="dialog" ref={dialogRef} onClose={onCancel}>
            <div className="dialog-body">
                <h2>{title}</h2>
                {text && <p>{text}</p>}
                <div className="dialog-actions">
                    {/* the safe choice comes first, so it's the one the keyboard lands on */}
                    <button className="button button-quiet" type="button" onClick={onCancel}>Never mind</button>
                    <button className="button button-danger" type="button" onClick={onConfirm}>{confirmLabel}</button>
                </div>
            </div>
        </dialog>
    );
}

export default ConfirmDialog;
