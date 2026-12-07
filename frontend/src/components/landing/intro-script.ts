// Kept outside the client component so the (server) page can inline it as a string.
export const INTRO_SEEN_KEY = "ff-intro-seen";

/** Runs before first paint: hides the intro if it already played in this browser session. */
export const INTRO_SKIP_SCRIPT = `try{if(sessionStorage.getItem("${INTRO_SEEN_KEY}"))document.documentElement.dataset.introSeen="1"}catch(e){}`;
