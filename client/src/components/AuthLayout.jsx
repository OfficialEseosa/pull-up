// The frame shared by the sign up and log in pages:
// a dark panel that says what Pull Up is, next to whatever form is passed in as children
import Panther from "./Panther.jsx";

function AuthLayout({ children }) {
    return (
        <div className="auth">
            <aside className="auth-brand">
                <Panther className="auth-panther" />
                <p className="wordmark">Pull Up<span className="dot">.</span></p>
                <div className="auth-pitch">
                    <h1>Never show up alone<span className="dot">.</span></h1>
                    <p>Find a group of Panthers headed to the same event, meet up on campus first, and walk in together.</p>
                </div>
                {/* an ordered list, because these really are steps that happen in order */}
                <ol className="auth-steps">
                    <li>Pick a PIN event or make your own plan.</li>
                    <li>Join a group of three or more.</li>
                    <li>Meet at a campus spot, then pull up.</li>
                </ol>
            </aside>
            <main className="auth-main">
                <div className="auth-form-wrap">{children}</div>
            </main>
        </div>
    );
}

export default AuthLayout;
