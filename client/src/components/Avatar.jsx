import { useState } from "react";
import { SERVER_URL } from "../api.js";

// A round picture of a person. Shows their photo if they have one, their initial if they don't.
// person needs { id, name or first_name, photo_v }. size is "xs", "sm", "md" (the default), or "xl".
function Avatar({ person, size = "md" }) {
    // flips to true if the photo fails to load, so we fall back to the initial
    const [failed, setFailed] = useState(false);
    const name = person.name || person.first_name || "?";
    // People without a photo get one of six colors, picked by their id so it never changes.
    // (% is the remainder after dividing: ids 0 to 5 map to tone-0 to tone-5, then it wraps around)
    const tone = " tone-" + (person.id % 6);

    // photo_v is 0 until someone uploads a photo, and goes up each time they change it.
    // Putting it in the address (?v=3) means a changed photo has a new address,
    // so the browser fetches it instead of showing the old saved copy.
    if (person.photo_v > 0 && !failed)
        return (
            <img
                className={"avatar avatar-" + size}
                src={`${SERVER_URL}/people/${person.id}/photo?v=${person.photo_v}`}
                alt=""
                onError={() => setFailed(true)}
            />
        );

    return <span className={"avatar avatar-" + size + tone} aria-hidden="true">{name.charAt(0).toUpperCase()}</span>;
}

export default Avatar;
