import { useLocation, useOutletContext } from "react-router";
import PinEvents from "../components/PinEvents.jsx";

// Home page: where you land after logging in
function Home() {
    // AppShell already asked the server who's logged in and passes the user down
    const { user } = useOutletContext();
    // the log in and sign up pages pass a success message along when they send you here
    const location = useLocation();
    const message = location.state?.message;

    return (
        <>
            {/* role="status" makes screen readers read the message without interrupting */}
            {message && <p className="flash" role="status">{message}</p>}

            <h1 className="home-title">Hey {user.first_name}, what are you pulling up to?</h1>

            <p className="home-lede">Everything happening at Georgia State, straight from PIN. Pick one and find your group.</p>
            <PinEvents />
        </>
    );
}

export default Home;
