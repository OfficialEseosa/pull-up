import { useEffect, useState } from "react";
import api from "./api.js";

// A hook most pages use to load their data: it asks the server for `path` and gives back
//   data   - what the server sent (undefined while it's still loading)
//   error  - a message if the request failed, "" otherwise
//   reload - a function that asks again, used after the page changes something
// Example: const { data, error, reload } = useFetch("/crews");
export function useFetch(path) {
    // loaded remembers which path the data belongs to, so data from an old page is never shown on a new one
    const [loaded, setLoaded] = useState({ path: null, data: undefined, error: "" });
    // attempt goes up by one on every reload(), which re-runs the effect below
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        // a page can pass null to say "nothing to load right now"
        if (!path)
            return;
        // if the page changes before the answer arrives, ignore the late answer
        let cancelled = false;
        api.get(path)
            .then((response) => {
                if (!cancelled)
                    setLoaded({ path, data: response.data, error: "" });
            })
            .catch((err) => {
                if (!cancelled)
                    setLoaded({ path, data: undefined, error: err.response?.data?.message || "Couldn't reach the server." });
            });
        // React runs this cleanup when the path changes or the page closes
        return () => { cancelled = true; };
    }, [path, attempt]);

    const current = loaded.path === path;
    return {
        data: current ? loaded.data : undefined,
        error: current ? loaded.error : "",
        reload: () => setAttempt((count) => count + 1),
    };
}

// Pulls the message out of a failed axios request, with a fallback for when the server is down
export function errorMessage(err) {
    return err.response?.data?.message || "Couldn't reach the server. Is it running?";
}
