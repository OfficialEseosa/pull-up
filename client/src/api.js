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

export default api;
