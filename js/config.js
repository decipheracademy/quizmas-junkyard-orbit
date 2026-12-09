// Junkyard Orbit settings. Change these without touching the game code.
window.JO_CONFIG = {
  // Paste the SAME Google Apps Script web-app link used by the other Quizmas games.
  // While empty, scores are kept safely on the device and sent later.
  SHEETS_URL: "https://script.google.com/macros/s/AKfycbzxAbynK-IJnqTZnjvMTBGATtzqUDDBsUL1kxRjUNJGn_zTyS02vBRsnm8DaHUpS7DC/exec",
  GAME_ID: "junkyard-orbit",
  GAME_NAME: "Junkyard Orbit",
  BOARD: "fun", // the shared Fun Games scoreboard
  // Fun games are saved apart from the skill-based games (their own "Fun Scores" tab).
  CATEGORY: "Entertainment",
  // Length of the game in seconds (after the short practice). The last BEAT_THE_CLOCK seconds are faster.
  PLAY_TIME: 180,
  BEAT_THE_CLOCK: 60,
  // Points (from the Quizmas brief)
  POINTS_PER_DELIVERY: 10,
  COMBO_BONUS_PER_STEP: 5,
  COMBO_MAX_STEPS: 8, // the combo bonus stops growing after this many steps (+40 per delivery)
  COMBO_TIMEOUT: 10, // seconds without a delivery before the combo ends
  MILESTONE_EVERY: 5, // a milestone every 5 deliveries
  MILESTONE_BONUS: 20,
  // How many pieces of junk the tug can tow at once
  TOW_LIMIT: 3,
  // "Back to my track" links. Open the game with ?from=graphics (or coding / video)
  // and the button takes students back there. Leave a link empty to hide its button.
  TRACK_LINKS: {
    graphics: "",
    coding: "",
    video: "",
  },
  TRACK_NAMES: { graphics: "Graphic Design", coding: "Coding", video: "Video Editing" },
  // Minimum time the loading screen stays up, so it never just flashes.
  LOADER_MIN_MS: 2400,
};
// Shared modules read the settings from this name.
window.DR_CONFIG = window.JO_CONFIG;
