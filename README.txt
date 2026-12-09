JUNKYARD ORBIT
Quizmas Season 3 · Game Hub · Fun game (open from every skill track)

WHAT IS IN THIS FOLDER
  index.html        The game (open this page to play)
  dashboard/        Fun Games Dashboard (password protected; shows only the two fun games)
  js/config.js      Settings: score sheet link, game length, points, "Back to my track" links
  css/, js/, fonts/, vendor/   Game files (do not rename)

PUT IT ONLINE (GITHUB + NETLIFY)
  1. Create an empty GitHub repository, e.g. quizmas-junkyard-orbit.
  2. Upload everything INSIDE this folder (not the folder itself).
  3. In Netlify: Add new site > Import an existing project > GitHub > pick the repository.
     Leave the build command and publish directory empty, then Deploy.

CONNECT THE SCORE SHEET
  Paste the SAME Google Apps Script link used by the other Quizmas games into js/config.js as SHEETS_URL.
  Scores go to the "Fun Scores" tab once the sheet's script is version 2 (see the setup guide).

OPENING IT FROM EACH SKILL TRACK
  Link to the same address from every track:  ?from=graphics   ?from=coding   ?from=video
  Put each track page's address in TRACK_LINKS in js/config.js for a "Back to ..." button on the results screen.

HOW IT PLAYS (about 5 minutes in total)
  Launch:   a short untimed practice (grab one bauble, deliver it). Students can skip it.
  Collect and deliver (first 2 minutes): fly into junk to tow it (up to 3 at once), then fly through
            the moving recycling portal or press FLING to throw it in.
  Beat the clock (last minute): the portal speeds up and warps to new places; more junk appears.
  Controls: phone/tablet = drag a thumb anywhere to steer + FLING button.
            computer = arrow keys or W A S D + Space to fling. P or Esc pauses.

SCORING (from the Quizmas brief)
  Each piece of junk delivered          10
  Combo: each delivery in a row          +5 per combo step (2nd in a row +5, 3rd +10 ... up to +40)
         A combo ends after a missed fling or 10 seconds without a delivery.
  Milestone: every 5 deliveries          +20
  There is no maximum score. Every play is saved; the dashboard shows each student's best score.

TESTING SWITCHES (for staff only)
  index.html?skip=1        jump straight into the game as "Test Player" (TEST-1)
  index.html?fast=1        a 30-second game, for quickly checking the flow

CREDITS
  GSAP (GreenSock standard no-charge licence), SheetJS (Apache 2.0).
  Fonts (SIL Open Font Licence): Bungee, Baloo 2, Nunito.
  The tug, junk, portal, space scenery, sounds and music are original to this game.

SCOREBOARD AND CLASS (version 3)
- Students type their name and pick their class. There is no Quizmas ID.
- A student is "name + class", and the scoreboard shows each student's latest score.
- The results screen has a 🏆 Scoreboard button. It shows every position, with medals and badges.
- Projector view: open <your game link>/scoreboard/ on the big screen.
  It goes full screen, shows the top 3 on a podium and refreshes every 30 seconds.
- Staff dashboard (<your game link>/dashboard/, password from Code.gs) has switches:
  - hide or show each scoreboard;
  - reveal each Total (starts on "Results coming soon…").
- Needs Code.gs version 3 in the score sheet. See the setup guide.
