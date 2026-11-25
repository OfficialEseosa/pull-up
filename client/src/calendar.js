// "Add to calendar": builds a small .ics file (the format every calendar app can open) and downloads it.

// calendar files want times like 20261202T233000Z, which is toISOString() with the punctuation taken out
function stamp(value) {
    return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

// commas, semicolons, and backslashes mean something in a calendar file, so they need a backslash in front
function safe(text) {
    return String(text || "").replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");
}

export function downloadCalendarFile(group) {
    // the calendar entry runs from the meet up time until the plan ends (or 2 hours after it starts)
    const end = group.ends_at || new Date(new Date(group.starts_at).getTime() + 2 * 60 * 60 * 1000);
    const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Pull Up//EN",
        "BEGIN:VEVENT",
        `UID:pullup-group-${group.id}@pullup`,
        `DTSTAMP:${stamp(new Date())}`,
        `DTSTART:${stamp(group.meet_at)}`,
        `DTEND:${stamp(end)}`,
        `SUMMARY:${safe("Pull Up: " + group.title)}`,
        `LOCATION:${safe("Meet at " + group.meet_spot)}`,
        `DESCRIPTION:${safe(`Meet your group at ${group.meet_spot}, then head to ${group.place || group.title} together.`)}`,
        "END:VEVENT",
        "END:VCALENDAR",
    ];

    // A Blob is a file that lives in memory. Making a link to it and clicking the link
    // is the standard way to make the browser download something the page built itself.
    const file = new Blob([lines.join("\r\n")], { type: "text/calendar" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "pull-up.ics";
    link.click();
    URL.revokeObjectURL(link.href); // frees the memory the file was using
}
