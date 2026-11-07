import { useState } from "react";
import { Link, useNavigate } from "react-router";
import api from "../api.js";
import AuthLayout from "../components/AuthLayout.jsx";
import { Field, PasswordField } from "../components/Field.jsx";

// the form starts with every box empty; the keys match the columns in the users table
const EMPTY_FORM = {
    first_name: "",
    last_name: "",
    school_email: "",
    personal_email: "",
    phone_number: "",
    password: "",
};

// One checker per field. Each returns the message to show, or "" when the value is fine.
// (the server checks all of this again, because anyone can skip the browser)
const CHECKS = {
    first_name: (value) => value.trim() ? "" : "Enter your first name.",
    last_name: (value) => value.trim() ? "" : "Enter your last name.",
    school_email: (value) => {
        if (!value.trim())
            return "Enter your GSU student email.";
        if (!value.trim().toLowerCase().endsWith("@student.gsu.edu"))
            return "Use the email that ends in @student.gsu.edu.";
        return "";
    },
    personal_email: (value) => {
        if (!value.trim())
            return "Enter a personal email.";
        // something@something.something, with no spaces
        if (!/^\S+@\S+\.\S+$/.test(value.trim()))
            return "That doesn't look like an email address.";
        return "";
    },
    phone_number: () => "", // optional, so anything goes
    password: (value) => value.length >= 8 ? "" : "Use at least 8 characters.",
};

// Sign up page
function SignUp() {
    // form holds what's typed in each box, errors holds the message under each box
    const [form, setForm] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});
    // formError is for problems that aren't about one box (like "email already registered")
    const [formError, setFormError] = useState("");
    const [sending, setSending] = useState(false);
    const navigate = useNavigate();

    // every input shares these two handlers; event.target.name says which box it was
    function handleChange(event) {
        const { name, value } = event.target;
        setForm({ ...form, [name]: value });
        // once a box has an error showing, re-check it on every keystroke so the message
        // goes away the moment it's fixed
        if (errors[name])
            setErrors({ ...errors, [name]: CHECKS[name](value) });
    }

    // check a box when the person leaves it, not while they're still typing in it
    function handleBlur(event) {
        const { name, value } = event.target;
        // don't complain about a box they just tabbed through without typing anything
        if (value)
            setErrors({ ...errors, [name]: CHECKS[name](value) });
    }

    async function handleSubmit(event) {
        // stop the browser from reloading the page like a normal form would
        event.preventDefault();
        if (sending)
            return;
        setFormError("");

        // run every checker and collect the messages
        const found = {};
        for (const name in CHECKS)
            found[name] = CHECKS[name](form[name]);
        setErrors(found);

        // if anything failed, put the cursor in the first bad box and stop here
        const firstBad = Object.keys(found).find((name) => found[name]);
        if (firstBad) {
            event.target.elements[firstBad].focus();
            return;
        }

        setSending(true);
        try {
            await api.post("/register", form);
            // the account exists now, so log straight in instead of making them type it all again
            await api.post("/login", { username: form.school_email.trim(), password: form.password });
            navigate("/home", { state: { message: `You're in, ${form.first_name.trim()}. Your account is ready.` } });
        } catch (err) {
            // the server sends { message } for errors it knows about; anything else is a network problem
            setFormError(err.response?.data?.message || "Couldn't reach the server. Is it running?");
            setSending(false);
        }
    }

    // the props every field has in common, so each <Field> below only lists what's special about it
    function fieldProps(name) {
        return {
            name,
            value: form[name],
            error: errors[name],
            onChange: handleChange,
            onBlur: handleBlur,
        };
    }

    return (
        <AuthLayout>
            {/* noValidate turns off the browser's own popups so our messages are the only ones */}
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <h2>Create your account</h2>
                <p className="auth-switch">Already have one? <Link to="/login">Log in</Link></p>

                {formError && <p className="form-alert" role="alert">{formError}</p>}

                {/* first and last name share a row on wide screens */}
                <div className="field-row">
                    <Field label="First name" type="text" autoComplete="given-name" required {...fieldProps("first_name")} />
                    <Field label="Last name" type="text" autoComplete="family-name" required {...fieldProps("last_name")} />
                </div>
                <Field
                    label="School email"
                    type="email"
                    hint="This proves you're a GSU student. You'll log in with it."
                    placeholder="jdoe1@student.gsu.edu"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck="false"
                    required
                    {...fieldProps("school_email")}
                />
                <Field
                    label="Personal email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck="false"
                    required
                    {...fieldProps("personal_email")}
                />
                {/* Phone is the only optional field (phone_number allows NULL) */}
                <Field label="Phone number" type="tel" autoComplete="tel" optional {...fieldProps("phone_number")} />
                <PasswordField
                    label="Password"
                    hint="At least 8 characters."
                    autoComplete="new-password"
                    required
                    {...fieldProps("password")}
                />
                <button className="button button-primary" type="submit" aria-disabled={sending}>
                    {sending ? "Creating your account..." : "Create account"}
                </button>
            </form>
        </AuthLayout>
    );
}

export default SignUp;
