//The profile and log out pages are sent straight from the server as html (like the class examples),
//so they can't use the React app's index.css. This file gives them the same look:
//page() wraps a piece of html in a full document with the Pull Up fonts and colors.

//The same colors and sizes as client/src/index.css, just the ones these pages need
const STYLES = `
    :root {
        color-scheme: light;
        --font-display: "Bricolage Grotesque", system-ui, sans-serif;
        --font-body: "DM Sans", system-ui, sans-serif;
        --bg: #f7f4f2;
        --surface: #ffffff;
        --border: #e4deda;
        --border-strong: #8a817b;
        --text-muted: #6b635e;
        --text: #3d3633;
        --ink: #1c1917;
        --orange: #ff5a36;
        --orange-hover: #ff7453;
        --orange-text: #c23410;
        --focus: #1d4ed8;
        --shadow-md: 0 1px 2px rgb(20 14 10 / 0.05), 0 4px 8px rgb(20 14 10 / 0.06), 0 8px 16px rgb(20 14 10 / 0.05);
    }

    *, *::before, *::after { box-sizing: border-box; }

    body {
        margin: 0;
        font-family: var(--font-body);
        line-height: 1.55;
        color: var(--text);
        background-color: var(--bg);
    }

    h1 {
        margin: 0;
        font-family: var(--font-display);
        font-size: 2.25rem;
        line-height: 1.1;
        letter-spacing: -0.02em;
        color: var(--ink);
    }

    p { margin: 0; }

    a { color: var(--orange-text); font-weight: 600; text-underline-offset: 0.15em; }

    /* the blue outline around whatever the keyboard is on */
    :focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }

    /* the "Pull Up." logo text and its orange period */
    .wordmark {
        font-family: var(--font-display);
        font-size: 1.75rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--ink);
        text-decoration: none;
    }
    .dot { color: var(--orange); }

    .button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.75rem;
        padding: 0 1.25rem;
        border: 1px solid transparent;
        border-radius: 10px;
        font-weight: 600;
        text-decoration: none;
        transition: background-color 120ms;
    }
    /* the main action: brand orange with dark text (white on this orange is too faint to read) */
    .button-primary { background-color: var(--orange); color: var(--ink); }
    .button-primary:hover { background-color: var(--orange-hover); }
    /* secondary actions: white with an outline */
    .button-quiet { background-color: var(--surface); border-color: var(--border-strong); color: var(--ink); }
    .button-quiet:hover { background-color: #ece8e8; }

    /* the white bar across the top, same as the home page */
    .topbar { background-color: var(--surface); border-bottom: 1px solid var(--border); }
    .topbar-inner {
        display: flex;
        justify-content: space-between;
        align-items: center;
        max-width: 52rem;
        height: 3.75rem;
        margin: 0 auto;
        padding: 0 1.25rem;
    }
    .topbar .button { min-height: 2.25rem; padding: 0 0.875rem; }

    /* keeps the page content in one readable column */
    .main { max-width: 52rem; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }

    /* the white box that holds the profile details or a short message */
    .card {
        max-width: 30rem;
        padding: 2rem;
        border: 1px solid var(--border);
        border-radius: 14px;
        background-color: var(--surface);
        box-shadow: var(--shadow-md);
    }

    /* profile: the big round badge with the person's initials, next to their name */
    .profile-head { display: flex; align-items: center; gap: 1rem; }
    .main .card { margin-top: 1.5rem; }
    .avatar {
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 4rem;
        height: 4rem;
        border-radius: 999px;
        background-color: var(--ink);
        color: white;
        font-family: var(--font-display);
        font-size: 1.5rem;
        font-weight: 700;
    }
    .profile-name { font-size: 1.25rem; font-weight: 700; color: var(--ink); }
    .muted { color: var(--text-muted); }

    /* the label and value rows under the name */
    .details { margin: 1.5rem 0 0; }
    .details div { padding: 0.875rem 0; border-top: 1px solid var(--border); }
    .details dt { font-size: 0.875rem; color: var(--text-muted); }
    /* overflow-wrap lets a long email break onto a second line on a narrow phone */
    .details dd { margin: 0; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }

    .actions { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.5rem; }

    /* message pages (logged out, not logged in): the card sits in the middle of the screen */
    .centered {
        display: grid;
        place-items: center;
        min-height: 100vh;
        padding: 1.5rem;
    }
    .centered .card { width: 100%; max-width: 26rem; }
    .centered h1 { margin-top: 1.5rem; }
    .centered p { margin-top: 0.5rem; }
`;

//wraps a page's html in everything a full document needs
//title is the browser tab's text, body is the html that goes inside <body>
function page(title, body) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <!-- makes the page fit a phone's screen instead of showing a zoomed-out desktop page -->
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title} | Pull Up</title>
    <!-- the same two Google fonts the React app loads -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=DM+Sans:opsz,wght@9..40,400..700&display=swap" rel="stylesheet">
    <style>${STYLES}</style>
</head>
<body>
${body}
</body>
</html>`;
}

//a small centered card with a heading, one line of text, and one button
//used for "you're logged out" and the other short messages
function messagePage(title, heading, text, linkUrl, linkText) {
    return page(title, `
    <main class="centered">
        <div class="card">
            <span class="wordmark">Pull Up<span class="dot">.</span></span>
            <h1>${heading}</h1>
            <p class="muted">${text}</p>
            <div class="actions">
                <a class="button button-primary" href="${linkUrl}">${linkText}</a>
            </div>
        </div>
    </main>`);
}

module.exports = { page, messagePage };
