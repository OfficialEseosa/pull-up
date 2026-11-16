import axios from "axios";

// One shared axios setup, so every request goes to the Express server
// without typing the full address each time.
// VITE_API_URL can override the address (handy later when the server isn't on localhost).
export const SERVER_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const api = axios.create({
    baseURL: SERVER_URL,
    // send the session cookie with every request, otherwise the server never knows we logged in
    withCredentials: true,
});

// The address of the log in page, with the page the person is on now tucked into "?from=",
// so that logging in can bring them straight back. encodeURIComponent makes the slashes safe to put there.
export function loginAddress() {
    return "/login?from=" + encodeURIComponent(window.location.pathname + window.location.search);
}

// Sessions end after an hour. When that happens the server answers 401 "Not logged in" to whatever
// the page asked for next, so this watches every answer and sends the person to the log in page
// instead of leaving them on a page full of errors.
// (an interceptor is axios's name for a function that sees every response before the page does)
api.interceptors.response.use(
    (response) => response, // a good answer passes straight through
    (error) => {
        const loggedOut = error.response?.status === 401 && error.response.data?.message === "Not logged in";
        // "/me" is left out because AppShell asks it on purpose to find out whether anyone is logged in
        if (loggedOut && error.config.url !== "/me" && window.location.pathname !== "/login")
            window.location.assign(loginAddress());
        // hand the error on, so the page's own catch still runs
        return Promise.reject(error);
    },
);

export default api;
