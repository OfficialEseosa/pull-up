import { useId, useState } from "react";

// One form field: a label, an input, and a line under it for a hint or an error.
// Every other prop (type, value, onChange, autoComplete, ...) is passed straight to the <input>.
export function Field({ label, hint, error, optional, children, ...inputProps }) {
    // useId makes a unique id so the label and the messages can point at this exact input
    const id = useId();
    const hintId = id + "-hint";
    const errorId = id + "-error";

    return (
        <div className="field">
            <label htmlFor={id}>
                {label}
                {optional && <span className="field-optional">Optional</span>}
            </label>
            <div className="field-control">
                <input
                    id={id}
                    className="field-input"
                    // aria-invalid and aria-describedby tell screen readers the field has a problem and read the message
                    aria-invalid={error ? "true" : undefined}
                    aria-describedby={error ? errorId : hint ? hintId : undefined}
                    {...inputProps}
                />
                {/* children is where PasswordField puts its Show / Hide button */}
                {children}
            </div>
            {/* an error replaces the hint, so there's only ever one line under the input */}
            {error
                ? <p className="field-error" id={errorId}>{error}</p>
                : hint && <p className="field-hint" id={hintId}>{hint}</p>}
        </div>
    );
}

// The same label-and-message frame as Field, for the two controls that aren't an <input>:
// control="textarea" makes a multi-line box, control="select" makes a dropdown (its <option>s go in children).
export function BigField({ label, hint, error, optional, control, children, ...controlProps }) {
    const id = useId();
    const hintId = id + "-hint";
    const errorId = id + "-error";
    // a variable that starts with a capital letter can be used as a tag: <Control> becomes <textarea> or <select>
    const Control = control;

    return (
        <div className="field">
            <label htmlFor={id}>
                {label}
                {optional && <span className="field-optional">Optional</span>}
            </label>
            <Control
                id={id}
                className={"field-input field-" + control}
                aria-invalid={error ? "true" : undefined}
                aria-describedby={error ? errorId : hint ? hintId : undefined}
                {...controlProps}
            >
                {children}
            </Control>
            {error
                ? <p className="field-error" id={errorId}>{error}</p>
                : hint && <p className="field-hint" id={hintId}>{hint}</p>}
        </div>
    );
}

// A password field with a Show / Hide button, so people can check what they typed
// (this is why the sign up form doesn't need a second "confirm password" box)
export function PasswordField(props) {
    const [visible, setVisible] = useState(false);

    return (
        <Field {...props} type={visible ? "text" : "password"}>
            <button
                type="button" // without this the button would submit the form
                className="field-toggle"
                onClick={() => setVisible(!visible)}
                aria-pressed={visible}
            >
                {visible ? "Hide" : "Show"}
            </button>
        </Field>
    );
}
