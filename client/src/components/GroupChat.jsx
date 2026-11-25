import { useCallback, useEffect, useRef, useState } from "react";
import api from "../api.js";
import Avatar from "./Avatar.jsx";
import { ICEBREAKERS } from "../constants.js";
import { timeAgo } from "../format.js";
import { errorMessage } from "../useFetch.js";

// The chat on a group's page. Only members see it.
// There's no live connection to the server, so it asks "anything new?" every 5 seconds.
function GroupChat({ group, me }) {
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [error, setError] = useState("");
    // A ref holds a value that survives between renders without causing one.
    // lastId is the newest message we already have, so each check only asks for newer ones.
    const lastId = useRef(0);
    const listRef = useRef(null);

    const fetchNew = useCallback(async () => {
        try {
            const response = await api.get(`/groups/${group.id}/messages?after=${lastId.current}`);
            const fresh = response.data.messages;
            if (fresh.length === 0)
                return;
            lastId.current = fresh[fresh.length - 1].id;
            // add the new ones to the end, skipping any we somehow already have
            setMessages((old) => old.concat(fresh.filter((message) => !old.some((have) => have.id === message.id))));
        } catch {
            // a missed check isn't worth an error message, the next one is 5 seconds away
        }
    }, [group.id]);

    // load the chat when it appears, then keep checking every 5 seconds until the page closes
    useEffect(() => {
        fetchNew();
        const timer = setInterval(fetchNew, 5000);
        return () => clearInterval(timer);
    }, [fetchNew]);

    // whenever a message is added, scroll the list down so the newest one is in view
    useEffect(() => {
        listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [messages.length]);

    async function handleSubmit(event) {
        event.preventDefault();
        if (!text.trim())
            return;
        setError("");
        try {
            await api.post(`/groups/${group.id}/messages`, { body: text });
            setText("");
            fetchNew(); // show it right away instead of waiting for the next check
        } catch (err) {
            setError(errorMessage(err));
        }
    }

    // every group gets one icebreaker question, picked by its id so all the members see the same one
    // (% is the remainder after dividing, which always lands on a valid position in the list)
    const icebreaker = ICEBREAKERS[group.id % ICEBREAKERS.length];

    return (
        <section className="chat" aria-label="Group chat">
            <h2>Group chat<span className="dot">.</span></h2>
            {/* aria-live makes screen readers read new messages as they arrive */}
            <div className="chat-list" ref={listRef} aria-live="polite">
                {/* this first "message" isn't in the database, it's just here so the chat never starts empty */}
                <p className="chat-starter">
                    You're meeting at <strong>{group.meet_spot}</strong>. To break the ice: {icebreaker}
                </p>
                {messages.map((message) => (
                    <div key={message.id} className={message.user_id === me.id ? "chat-message is-mine" : "chat-message"}>
                        {message.user_id !== me.id && <Avatar person={{ id: message.user_id, name: message.first_name, photo_v: message.photo_v }} size="sm" />}
                        <div>
                            <p className="chat-meta">{message.user_id === me.id ? "You" : message.first_name}, {timeAgo(message.created_at)}</p>
                            <p className="chat-bubble">{message.body}</p>
                        </div>
                    </div>
                ))}
            </div>
            {error && <p className="form-alert" role="alert">{error}</p>}
            <form className="chat-form" onSubmit={handleSubmit}>
                <label className="visually-hidden" htmlFor="chat-text">Message</label>
                <input id="chat-text" className="field-input" value={text} onChange={(event) => setText(event.target.value)} placeholder="Say something to the group" maxLength="500" autoComplete="off" />
                <button className="button button-primary button-small" type="submit">Send</button>
            </form>
        </section>
    );
}

export default GroupChat;
