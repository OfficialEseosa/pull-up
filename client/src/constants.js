// Lists the forms offer as choices. The server keeps its own copy of the ones it checks.

// Well-known public spots on the Atlanta campus, offered as one-tap choices for where a group meets.
// (a host can still type any other place)
export const MEET_SPOTS = [
    "Student Center East lobby",
    "Student Center West entrance",
    "Unity Plaza",
    "Panther Quad",
    "The Bronzie panther statue",
    "Campus Greenway",
    "Hurt Park",
    "Library North entrance",
    "Urban Life Plaza",
    "Langdale Hall lobby",
    "Recreation Center lobby",
    "Petit Science Center lobby",
    "25 Park Place lobby",
    "Aderhold Learning Center lobby",
    "Piedmont Central lobby",
];

// One word for the mood of a group (the server checks against the same list in routes/groups.js)
export const VIBES = ["Chill", "Hype", "First-timers", "Study break", "Here for the food", "Deep talks"];

export const CLASS_YEARS = ["Freshman", "Sophomore", "Junior", "Senior", "Grad student"];

export const REPORT_REASONS = ["Harassment", "No-show", "Made me feel unsafe", "Fake profile", "Spam", "Something else"];

// A question pinned to the top of every group chat so nobody has to send the first awkward message.
// Each group gets one picked by its id, so everyone in the group sees the same question.
export const ICEBREAKERS = [
    "What's the best thing you've eaten near campus?",
    "What class would you tell everyone to take before they graduate?",
    "What's a song you've had on repeat this week?",
    "Where's your go-to study spot?",
    "What's something you've been meaning to try in Atlanta?",
    "What's the last show you finished way too fast?",
    "Coffee, tea, or energy drink to survive finals?",
    "What brought you to Georgia State?",
];

// PIN's category names on the left, what we show people on the right.
// Anything not listed here (like "Unknown") just doesn't get a label.
export const CATEGORIES = {
    Social: "Social",
    Arts: "Arts",
    Athletics: "Athletics",
    Cultural: "Cultural",
    CommunityService: "Service",
    ThoughtfulLearning: "Learning",
    Spirituality: "Spirituality",
    Fundraising: "Fundraising",
    GroupBusiness: "Org meetings",
};
