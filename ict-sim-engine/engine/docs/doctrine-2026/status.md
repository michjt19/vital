# Status and follow-ups

Running list of what is shipped, in progress and waiting on Sam. Newest first. Entries are not rewritten, so an older one can name a file or page that has since gone.

## 2026-12-30: Replies to reports (live, approved by Sam)

- Sam asked whether people who report a problem should get a reply, then chose to build it from the clickable sample (`reports/Replies to reports, sample.html`), 2026-12-29. Replaces "Soldiers cannot see the status of their own reports" (roadmap 3.4).
- The Soldier: ticks "This is an accessibility problem" if it is one, sees a notice on Home when there is a reply, and reads and answers it in My reports. My reports shows in the menu once a report has been sent. The Accessibility page has a Report a problem button for signed-in people.
- The administrator: replies with Question, Fixed or No change. Fixed and No change close the report. A task mistake can be closed without a reply; an accessibility problem cannot, and the database enforces that. The number on Admin now counts accounts to approve plus reports to look at.
- No VITAL screen shows the administrator who sent a report. The security log can link a report's text to an account ID, as before; Privacy now says administrators can read it. No email is sent and no reply time is promised.
- Reply and answer text is not copied to the security log, so it goes when the account is deleted. The report's own text still is, as before. About → Privacy says both.
- Admins can now change only a report's status, not its text, because the Soldier sees that text as their own words.
- Still true: nobody can report a problem without an account.
- Database: `20261230044344_issue_replies.sql`, applied to live 2026-12-30 before the app, after a trial run there that was rolled back. 98 of 98 checks in `supabase/tests/security_rls.sql` pass on live. Tested first on a throwaway Postgres (PGlite): all 27 migrations apply in order, and five rules broken on purpose, one at a time, were each caught.
- Reviews 2026-12-30: compliance passed, with wording points taken (Privacy now says accessibility reports are stored and that administrators can read the security log; an unsent report says to stay signed in). The consistency audit found that an admin screen left open on a second device could close a report that already had a reply. The database now refuses that.
- Also fixed: the "0 / 500" counter was too faint in the dark theme (4.34 to 1, 4.5 needed), the report box did not follow the dark theme, and the logo link on the public pages was 20 px tall on a 320 px screen (24 needed).
- Tests: `issues_unit.mjs`, `issues_ui.py` (a Soldier and an admin with one pretend server), `access_ui.py replies`, `security_rls.sql`. Every browser suite was run 2026-12-30. `medical_lane_ui.py` now waits for the oximeter to be put away; on a busy computer it could click a button that had just gone. Still failing, on the live version too: `eng_ci0037.py`, because the intro of that task (switched off on the site) no longer says "Training aid".

## 2026-12-29: Privacy page checked against the code, the live database and the two hosts (live 2026-12-30, approved by Sam)

- Sam asked for the page to be accurate with every system and process involved, 2026-12-29. Every sentence was checked against the source, the live Supabase project (rules, delete function, security log, server logs, sign-in settings) and what GitHub and Supabase publish.
- What it said was mostly right. Left out: connection logs (GitHub logs every visitor's IP address; Supabase logs IP address, approximate location, browser, email and account ID), notes on validation dates, the scrambled password, what the data is used for, and that display settings stay after signing out.
- Now stated: a waiting, not approved or suspended account cannot be deleted by its owner yet, because the Settings page only opens for approved accounts.
- Layout: Sam asked whether Privacy should be built like Accessibility, 2026-12-29. It is now one column with the same headings, width and spacing, and each topic is a real heading, so a screen reader can jump between them. About keeps its two columns inside its panel. `landing_ui.py` checks that the two pages match.
- The page has a "Last updated" date. Change it whenever the text changes. Text is still written once, in About.
- Will make the page wrong: turning on email through Resend, or moving Supabase to a paid plan (docs/OPERATIONS.md section 9).
- Not done: no contact for privacy questions (Sam: no public email address, 2026-12-29).

## 2026-12-29: Accessibility: the site checked and fixed, and a full page about it (live)

- Sam: develop the accessibility page first, make sure the standards are met across the site, "do it correctly and to what is standard and required", 2026-12-29. Privacy and Accessibility are two pages now (Sam: "split them", the same day). The addresses `#privacy` and `#accessibility` did not change.
- The standard: designed and tested against WCAG 2.2 Levels A and AA. Section 508 uses WCAG 2.0 A and AA. The page follows the Section508.gov statement guidance and W3C's. It says VITAL does not meet every part, and lists the gaps. VITAL is not a federal agency's site, so it names no 508 office or complaint process.
- The worst fault: the skin and telemedicine tasks could not be finished without a pointer, because looking closely only worked by tapping the patient. Examine now has "Choose an area from a list". A choice there is judged exactly like a tap.
- New in the simulator: a "Move view" pad (turn, tilt, zoom, start again), one line that reads out each new step and result, a heading and name for screen readers, arrow keys that move through a list of options without picking one, and a layout for 400% zoom.
- Across the site: the focus outline can always be seen, each page has its own name in the tab and moves focus to its heading, the closed phone menu is skipped, dialogs give focus back, fields and chosen buttons have edges that can be seen, and Windows high contrast works.
- Trauma lane: the enemy fires 2 or 3 shots at a time, not 2 to 4, so there are never more than three flashes in a second (WCAG 2.3.1).
- `tests/access_ui.py` is the check behind the page. **A task must pass it before it goes live**: the hands-on tasks have not been checked. It uses axe-core, a tool for the test only that never ships.
- Not done: the ADTMC and JTS pages are pictures of text. Nothing has been tested with a screen reader or by people with disabilities.
- Reporting a problem: the page points to "Report an issue with this task" on every task page. There is no public email address (Sam: finish without it, 2026-12-29), so someone without an account cannot report a problem yet. The page says so.

## 2026-12-29: Landing page on a phone, the words fill the column (live)

- Sam asked whether the headline, the text under it and the Privacy and Accessibility links should be centered on a phone, and left the choice to Claude, 2026-12-29. Both ways were tried. They stay on the left: the logo, steps and notice all start on that edge, and the text under the headline is three lines long.
- What looked off was an empty strip on the right. The headline is larger on a phone (about 42 px instead of 35 on a 375 px screen), and the text under it uses the full width instead of breaking early. From about 480 px wide each of its two sentences has its own line.
- Privacy and Accessibility are 44 px tall to tap on every signed-out page (was 41).
- Tablet and computer sizes did not change. `landing_ui.py` checks the shared left edge, the filled column and the tap height at 390 and 320 px with large text.

## 2026-12-29: Landing page, the three screens answer at once (live)

- Sam noticed a lag when pointing at the three screens. It was the code: every small mouse movement restarted the wait, so nothing happened until the mouse stood still. Sam said to fix it, 2026-12-29.
- The wait is now 60 ms (was 110), counted from arriving on a step, and movement does not restart it. After a change the mouse must go 32 px before it can bring another screen forward, because the screens slide under it.
- The slide takes 0.55 s (was 0.95) and is more even: before, most of it was over in the first third and the rest crept. Clicking, the Tab key and reduced motion work as before.
- `landing_ui.py` has a test for each of the two faults. Both failed first.

## 2026-12-29: Landing page, proportions at the top (live)

- Sam said the top of the page felt off. The headline was four times the size of the text under it, and Request access lined up with nothing. Picked by Sam from a now-and-suggested picture, 2026-12-29.
- On a computer the headline is smaller (at most 78 to 62 px), the text under it larger (18 to about 22 px), and Request access a little larger, ending exactly where the headline ends. The headline and the row under it are one block, which shrinks as a whole in a narrow window or with large text.
- On a tablet and a phone the sizes and layout did not change; only the headline's letters stand very slightly further apart.
- `landing_ui.py` checks the shared edges, also with large text and with a message showing above the headline.

## 2026-12-29: Landing page, Request access beside the text (live)

- Alone at the far right, Request access was too far from the text under the headline. Sam asked for the text to reach further right or the button to stand right beside it, 2026-12-29. The button moved: one long line would wrap again in a narrower window or with larger text.
- Each of the two sentences keeps its own line on a computer or tablet. On a tablet the button stays under the text, and on a phone nothing changed.
- `landing_ui.py` checks the space between the text and the button.

## 2026-12-29: Landing page, one Sign in (live)

- The landing page had two ways to sign in, close together. "Already approved? Sign in" beside Request access is gone; the Sign in button in the top bar stays, the same as on the other signed-out pages. Sam asked about the two and left the choice to Claude, 2026-12-29.
- Request access now stands alone, in line with the right edge of Sign in. The line under the headline breaks between its two sentences on a computer screen. The words themselves did not change.
- `landing_ui.py` checks that the page has one Sign in, in the top bar.

## 2026-12-29: Landing page, three screens in depth and new wording (live)

- Sam picked "Screens in depth" from five whole pages. The picture beside the headline and the three cropped step pictures are gone. In their place are three whole computer screens at an angle, one in front, with the steps' words in columns under them.
- Pointing at a screen or its words brings it forward; so does a click or the Tab key. When first seen, the first screen comes forward once by itself. With reduced motion nothing moves by itself. On a phone each screen sits under its own words.
- Each screen is a different task and patient: dental (the coach corrects a mistake), gynecology (the Evaluation action list) and skin (results with one measure missed). `tests/landing_pictures.py` retakes them. `run.webp` was removed.
- Wording at the top: "A new approach to ICT training." Sam wants to highlight the new approach, short and professional, and would like VITAL to cover every healthcare MOS and AOC one day, so only the line under the headline names 68W. Approved by Sam, 2026-12-29.
- Tests: `landing_ui.py` checks each way of bringing a screen forward, that the two behind still show, and that the words stay clear of the screens, from 1440 down to 320 px.

## 2026-12-28: Sign-in server down, the algorithm button, reminder emails (live)

- Sam said to go on fixing. These are three of the known faults left after the second pass below. Each had a failing test first.
- **VITAL would not open while the sign-in server was down.** When the saved sign-in had run out, the start-up screen stayed for about 28 seconds, or for over a minute if the server gave no answer. VITAL now opens after 6 seconds (`SIGNIN_WAIT_MS` in `main.js`). The start page says the server cannot be reached, and the page the soldier asked for opens by itself once it answers. The sign-in and the record stay on the device.
- **Text slid under the algorithm button** on wide screens (the note, and telemedicine's script and call) on a phone held sideways. The panel now stops short of the button, which shows only its book there; its name stays for screen readers (`template.html`).
- **Reminder emails would have gone to suspended accounts.** The daily job now writes to approved accounts only, and sends nothing if it cannot read the account list. The emails are not switched on yet. The change reaches Supabase only when the `validation-reminders` function is deployed again, which a merge does not do.
- Not changed: signing out still signs the soldier out on every device. It is Supabase's default, not a recorded decision, and it is also what ends the sign-in on a lost phone. Sam's call.
- Tests: `reminders_unit.mjs` (new; runs the real function, in CI), `session_ui.py down`, and a check in `sideways_ui.py` that nothing scrolls under the button, on phones and tablets.

## 2026-12-28: A second pass: stale pages, stuck runs, less wasted work, phones held sideways (live)

- Sam asked for another pass over the code for anything to fix or speed up, and then for what it found to be done. Each change had a failing test first.
- **Home said "Not started" after signing in**, although the account held runs, until the page was left and opened again. Home, Tasks, a task's page, My training and Practice lanes are now drawn again when records arrive from the account or another tab (`redrawPage` in `main.js`). The soldier keeps their place, and Settings and open runs are left alone.
- **A run got stuck when the sign-in ended.** The run stayed on top of the start page, a lane's clock ran on, and Exit did nothing. The run now closes and the page says why (`closeRuns` in `main.js`). No result is saved for that run, because nobody is signed in any more; a lane then lists as not finished.
- **Less wasted work.** Pages no longer fetch photos they do not show (133 KB). A sick-call scene is drawn in full only while something happens or moves, and 4 times a second otherwise (`setStill` in `render.js`). The picture behind a lane's start page is drawn at about a third of the rate.
- **Phones held sideways.** The step panel had almost no room for the choices. It now has nearly the full height beside the patient, who has the space above the tray (`template.html`). The smallest phones, which got the upright layout, are covered too, and the panel stays clear of a camera notch.
- Found on the way and fixed: on phones held upright, Exit's question hid its two answers behind the buttons, and in Evaluation an action could open part way down. On upright tablets the algorithm button covered Simulation Guide while writing the note. Turning a phone or tablet now moves the view to suit the new shape at once.
- Not changed: signing out still signs the soldier out on every device. Nothing was tried on a real phone or tablet.
- Tests: `session_ui.py`, `idle_ui.py` and `sideways_ui.py` (new; real pages), and three more sizes in `tray_ui.py`. `account_server.py` is the pretend account server they share with `tabs_ui.py`.

## 2026-12-28: Both of patient A's feet in view on upright tablets (live)

- Sam said to fix it. In the skin task, the close-up of patient A's feet used one fixed distance on every screen but phones. On an upright tablet the space beside the step panel is narrower than both feet, so one foot was partly behind the panel and the other was cut off at the edge.
- The view now moves back just far enough for both feet to fit beside the panel, and centres them there (`feetView` in `casescene.js`). A phone held sideways had the same fault and is covered too. On a laptop the distance is the same as before, and the feet sit slightly further right.
- Not changed: turning the tablet during the close-up does not move the view until the next step that moves it.
- Tests: `derm_ui.py feet` (eleven screen sizes, measured on his foot surface, and the real exam step on an upright tablet).

## 2026-12-28: Every tray item in reach on tablets (live)

- Sam said to fix it. In all five sick-call tasks, screens from 701 to 1273 px wide cut off the ends of the tray, and a finger cannot scroll it, because a touch on an item picks it up. On a 1024 px tablet four of the twelve items were out of reach by finger, two at each end.
- The tray now shows all twelve at once at those sizes: two rows, or three on an upright tablet (`template.html`). Phones held upright and wider screens look the same as before.
- Found, not changed: on an upright tablet, the skin task's close-up of patient A leaves his feet partly behind the step panel and partly off the edge. On a phone held sideways, the step panel is too short for its content.
- Tests: `tray_ui.py` (new; all five tasks at eight sizes, and a finger drag on a tablet). Needs the all-tasks build.

## 2026-12-28: Four small fixes: profile, lane ending, welcome tour, tray drag (live)

- The last four from Sam's bug hunt. Each had a failing test before it was changed.
- **An emptied unit or MOS came back after a reload.** A blank was never sent to the account. Settings now sends a blank only for a detail the soldier emptied, so a page that has not loaded the saved profile yet still erases nothing. Every device then follows the account: a blank MOS or unit beside filled details counts as emptied, because registration saves all four together. The name is required and rank is not in Settings, so neither can be emptied.
- **Leaving a lane on its ending screen pulled the medic back to the review.** Closing a lane now stops everything it had planned (`lane/screen.js`). The same fix covers the radio call: a medic who left during it and opened the lane again had Instruction start by itself.
- **The welcome tour opened on top of a practice lane** for a new account. It now waits until the next page load outside the lane, as it already did for tasks.
- **A touch drag the phone interrupted left the item on screen**, and the next tap used it. It now goes back to the tray (`caseplayer.js`).
- Found, not changed: on screens narrower than about 1280 px that are not phones, the first items in the tray cannot be reached (Shears at 1180 px; Shears and Exam gloves at 1024 px; also Tourniquet at 820 px).
- Tests: `sync_unit.mjs` and `onboarding_unit.mjs` (rules, run in CI); `settings_ui.py` (new), `medical_lane_ui.py left`, `derm_ui.py touch` and `tour_ui.py` (real pages).

## 2026-12-28: Training records with VITAL open in two tabs (live)

- Sam asked for a bug hunt, then for these three to be fixed. All three were reproduced first, against a fake account server.
- **One soldier's runs could reach another soldier's account.** On a shared computer, a tab left open after a sign-out put the last soldier's record back on the device, and the next soldier's sign-in uploaded it. A sign-out, an account deletion or Start fresh in one tab now makes every other VITAL tab load again, and no tab can save a record that is no longer the device's.
- **A tab could look signed in and save nothing.** This happened when the sign-in came from another tab, or late from the sign-in server. Every signed-in page now starts the account's sync the same way (`startAccount` in `main.js`).
- **Two tabs overwrote each other's records.** Each save now joins what the other tabs saved (`refresh` in `store.js`).
- Start fresh now gives the device a new Learner ID, as a sign-out already did: that ID is how a tab tells one soldier's record from the next.
- Not changed: with the sign-in server unreachable, the start-up screen still lasts about 28 seconds. Runs already sent to the wrong account before this fix are not found or moved.
- Tests: `tabs_unit.mjs` (rules, runs in CI) and `tabs_ui.py` (real tabs).

## 2026-12-28: Landing page pictures retaken; "(not sunburn)" removed (live)

- Sam asked for both. The three step pictures on the landing page show today's screens: the coached step, the Evaluation action list (it was the patient), and the new results page. The big picture at the top still matches and was left alone.
- "(not sunburn)" is out of the skin task's first coaching line, which also shows in the first picture. It came from ADTMC decision point 1. The task's own question still asks "Is it painful? Could it be sunburn?", and its "Still to do" line still says "pain or sunburn".
- Retake the three pictures after a design change with `tests/landing_pictures.py`.

## 2026-12-27: Both practice lanes, and the Start box first on phones (live)

- Sam approved the go-live (D44). The Practice lanes page, trauma lane 1 and medical lane 1 are on the live site, each with Instruction and Evaluation. The older Quick lane page is gone; older lane results still open for review.
- **Why the normal dev server never showed them:** it shows what the live site shows, and the lanes had their own switch and server (port 3401). The switch is now on for everyone, so `vital` (port 3400) shows them and `lanes-not-live` is removed.
- Nothing in the lanes is marked verified. The clinical sign-off is still open, as it is for the five tasks.
- **Fixed before the launch:** a graphics chip reset during a lane left a dead picture with the clock still running. The lane now closes, says why, and saves an Evaluation as left early, with no GO or NO-GO. It opens again without a reload (`lane/player.js`, checked in both `early` tests).
- Task pages on phones: see the next entry.
- Tests: every part of `trauma_lane_ui`, `trauma_coach_ui`, `medical_lane_ui` and `medical_coach_ui` against the shipped build (`LANE_DIST=dist`), `lanes_page_ui`, `pulled_ui`, `tour_ui`, `roles_ui`. `deploy_smoke.mjs` now fails a build that is missing a lane file. The lane tests' own little web server turned files away now and then, which looked like a lane that never loads; fixed in `lane_common.py`. Run them two at a time at most on a small laptop.
- Help now says how lanes are graded: only a missed critical step or harmful treatment makes a NO-GO (D39, D42). Sam said to add it, 2026-12-28. Live.
- Left in the code, off the site: the older Quick lane page and its tests (`lanes_ui.py`, one part of `d4_ui.py`; `VITAL_LANES=0`).

## 2026-12-27: Task page stays as it is (Sam)

- A new task page with the start buttons at the top was built in the dev server. Sam looked at it and prefers the previous page, so it was taken out. It never went live. The work is in the history (aee64bf). Do not redesign this page again unless Sam asks.
- **One change Sam approved (live):** on phones only (760 px wide or less) the Start box comes first. It used to sit about two screens down. The look and the laptop page are unchanged. Test: `tests/tasks_ui.py`.

## 2026-12-27: Practice lane questions answered (lanes still switched off); one line off Request access (live)

- Sam answered the eight open lane questions one by one (D43). Seven keep the lanes as built. One adds a line to the medical lane, in the coach and in every review: a patient who cannot breathe lying down may lean back. Nothing new is graded.
- **Still waiting:** Sam plays both lanes and signs them off (D41, D42). They stay switched off.
- "Free for Army personnel." is gone from Request access (Sam).

## Later task: password reset emails through Resend (Sam, 2026-12-27: not needed for now)

- **Do it before inviting soldiers.** Until then a reset link reaches only members of the Supabase organization, although the page says one is on its way.
- Waiting on Sam: sign in to Resend, and a domain to send from. Nothing is set up or changed yet. Steps: `MANUAL_STEPS.md` §1.2.

## 2026-12-27: Sign in, Request access and the password pages (live)

- Sam left the choice between two samples to Claude: the plain form, with no picture and no slogan. The two password pages match it.
- Each field says what is missing or wrong under itself, and the first one gets the cursor. Passwords have Show / Hide and one box, so `regConfirm` and `resetPwConfirm` are gone from the page (nothing stored used them). All other ids are the same.
- "Log in" is now "Sign in" on every signed-out page.
- **Privacy fix:** asking for a second reset link too soon used to show a different message, and the server refuses that only for an email with an account. It now reads the same for every email (`resetRequestText` in `src/authmsg.js`).
- Tests: `tests/auth_enter.py`, `tests/auth_scroll.py`, `tests/authmsg_unit.mjs`. Reviewed by the compliance reviewer; its fixes are in. Its note for Sam: "Free for Army personnel." (already on the live page) could suggest the Army offers VITAL.

## 2026-12-27: Practice what you missed (live)

- Sam asked for a button that knows what each soldier missed. After a NO-GO on a sick-call task, Home, the task's page and the results offer it. It reruns only the steps missed on that soldier's last test, coached, with the same patient. Earlier steps they did not miss are done for them and can be read under "What you know so far".
- **How it knows:** the test's own record (its `errorLog` and patient). Each task's `practice.js` says which coached step each error belongs to and which picks are right; `src/engine/missed.js` builds the list. A record that cannot say what was missed offers the whole coached task instead.
- **Records:** stored as `practice.completed`, with `steps` and `run` (the test it came from). It is never a run and never changes a GO or NO-GO. No older record changes.
- **For Sam to know:** a dental patient who needed no filling but got one practices that miss on the treatment step, because that patient has no filling step.
- Tests: `tests/missed_unit.mjs`, `tests/missed_ui.py`. Reviewed by the compliance reviewer and the consistency auditor; their fixes are in.
- Waiting for approval now says "Questions? Contact the Site Administrator."

## 2026-12-27: Page updates (live)

- Results after a sick-call Evaluation, Task catalog, signed-out header and footer, Waiting for approval, and My training now share one look and one set of status words. The words are in `src/home.js` (`HOME_TAG`).
- **Ready number on My training:** a task missed since its GO no longer counts as ready, so the number matches the table (Sam left this one to Claude). The earlier GO stays on the record; nothing stored changed.
- Dates are month first everywhere, like December 23, 2026.
- Both practice lanes are still switched off.

## 2026-12-26: Everything merged to `master`; both practice lanes still switched off (NOT live)

- Sam asked for one copy: the trauma lane coach (D41) and medical lane 1 (D42) are now on `master` with the live pages. `trauma-lane-coach` is gone.
- **The lanes stay behind `VITAL_LANES`.** Merging is not approval: D41 and D42 still wait for Sam to play them, and both kinds of lane go live together (D37).
- **Public with this merge, although the lanes are off:** their code, notes and tests on GitHub, and some of their text inside the live page file. Nobody can open a lane on the live site.
- `.claude/launch.json` now has `vital` (port 3400, no switches, shows what the live site shows) and `lanes-not-live` (port 3401, the lanes switched on, for playing them). These replace `vital-preview` and `vital-lanes`.

## 2026-12-25: Medical lane 1 built, waiting for Sam to play it (NOT live)

- New: a first-person lane in the battalion aid station on the DA 7741 structure. A Soldier with an itchy rash turns out to have a severe allergic reaction. Instruction has eight stages with a coach; Evaluation runs on the clock (D42, needs Sam's sign-off). Nothing in it is marked verified.
- The player, screen and coach are now shared by both lanes (`src/lane/`). The trauma lane's rules, words and records did not change.
- Tests: `tests/medical_coach_ui.py`, `tests/medical_lane_ui.py`, `tests/medical_unit.mjs`; `tests/lane_coach.py` and `tests/lane_common.py` are shared with the trauma tests.
- Reviewed by the medic trainer, the compliance reviewer and the consistency auditor; their fixes are in.
- For Sam to decide: the five points at the end of D42.
- With the switch off nobody can open either lane, but some of their text is still packed in the page file. It matters only if this branch is merged before Sam approves.
- On branch `trauma-lane-coach`, on this computer only. Still behind `VITAL_LANES`.

## 2026-12-25: Trauma lane 1 has Instruction and Evaluation, waiting for Sam to play it (NOT live)

- Instruction is new: a coach takes the medic through nine stages, first shot to handoff, with no score and no clock (D41, needs Sam's sign-off). Evaluation keeps its rules, scoring and records; its menus are simpler.
- The look was redone: film colors, dust, smoke, near hits that shake the picture, new gloves, camera cuts.
- Tests: `tests/trauma_coach_ui.py` (whole lane by buttons and by mouse, Show me, mistakes, phone, keyboard only, every starting stage), `tests/trauma_lane_ui.py`, and the `trauma_*` unit tests.
- Reviewed by the compliance reviewer and the consistency auditor; their fixes are in.
- On branch `trauma-lane-coach`, on this computer only. Still behind `VITAL_LANES`.

## 2026-12-24: Practice lanes page and trauma lane 1 built, waiting for Sam to play it (NOT live)

- Built behind a switch (`VITAL_LANES=1`), off in the live build: the new Practice lanes page (D37) and trauma lane 1, a trench assault casualty from first shot
  to handoff and review (D38 to D40). `verified: false`. Sam has not played it.
- Reviewed by the medic trainer, compliance and consistency reviewers; their fixes are in. What Sam still rules on is marked in D40 (needle angle: NEED SOURCE).
- The local preview starts from `.claude/launch.json` (`vital-lanes`, port 3401).
- Tests: `tests/trauma_lane_ui.py` (whole lane, by hand, keyboard only, leaving early), `tests/lanes_page_ui.py`, and the `trauma_*` and `motions` unit tests.
- Not started: the medical lanes (DA 7741). Both kinds of lane go live together (D37).

## 2026-12-23: codebase cleanup, Instructor page removed

- The Instructor page is gone (Sam). An old `#instructor` link opens Home. The "Quick start: running a session" card stays on Help.
- "Knowledge pass" and "Tests passed" show only when a task that is switched on has a knowledge check, or the soldier has taken one. None of the five live tasks has one.
- Unused code, old plans and dead tests removed; guides brought up to date. No change to any task, grading, or saved record.
- Next, with Sam: practice lanes in two parts, a trauma lane on DA 7742 and medical lanes on DA 7741 (D36).
- Follow-up: the confidence question before and after a run is not yet in the sick-call tasks.

## 2026-12-23: 0165, 0167, 0168 and 0239 switched on (LIVE)

- Sam approved all four (D35). `LIVE` (`src/catalog.js`) now lists five sick-call tasks: 0125, 0165, 0167, 0168 and 0239. This replaces every "NOT live",
  "not in `LIVE`" and "waiting for Sam to play it" line in the entries below.
- No change to patients, grading, wording or saved records. `verified: false` on all five: no clinical SME sign-off yet (D10).
- Home readiness counts live ICTs, so a soldier who was GO on the skin task goes from 1 of 1 to 1 of 5.
- Still open, not blocking: the `NEED SOURCE` lines in D29 to D32.

## 2026-12-23: 0165, 0167, 0168 and 0239 merged to `master` together (NOT live)

- One PR carries all four sick-call tasks and decisions D29 to D34. None is in `LIVE`, so soldiers do not get them yet.
- **Live with this merge:** the skin task (0125) moves to version 0.5.0. Instruction says why each step matters, results show the learner's own order,
  a self-care patient sent to the provider is noted, not a NO-GO (D34), and a truthful note no longer fails after a wrong treatment (D33).
- **Public with this merge, although the tasks are off:** the ADTMC C, I and L-2 pages, seven JTS CPG 94 pages and the second patient's model files.
- **Still waiting:** Sam plays the four tasks. Each then goes live on its own: add it to `LIVE` (`src/catalog.js`), update `pulled_ui.py`, ship by PR.
- The "local branch" and "waiting to merge" lines in the four entries below are history: that work is all on `master` now.
- The 0120 and 0122 drafts and source packs are still local only, until their licensing wording fix.
- The local preview starts from `.claude/launch.json` (`vital-preview`, port 3400) with the skin task and these four switched on.

## 2026-12-23: 081-68W-0239 Gastrointestinal Complaint built, waiting for Sam to play it (NOT live)

- **2026-12-23, later:** Sam delegated the open questions in D31 and D32. Rulings: D33. Then the rest of D29 and all of D30, and the skin task's grading: D34. Still waiting: Sam plays the four tasks.
- Three patients (D32): A diarrhea in a cook (bismuth, self-care), B belly pain that could be appendicitis (hold treatment, Provider Now), C vomiting
  with dehydration (IV fluids, Provider Now). Instruction and Evaluation both work. `verified: false`; not in `LIVE`. Sam has not
  played it.
- Reviewed by the medic trainer, compliance, consistency and code reviewers; fixes are in. Where the trainer wanted a softer or stricter grade, it is a
  question in D32 (10-14), settled by D33.
- The skin task (live) and the gynecological task failed a truthful note after a wrong treatment was followed by another. Fixed on this branch (D33); the
  live site keeps the old behavior until this merges. The same goes for the skin task's self-care patient sent higher, now noted (D34).
- New in 3D: a stethoscope on the belly, and an IV line that stays in his arm when he lies back or sits up (`src/engine/caseiv.js`).
- Local branch `gi-0239`, on top of `dental-0168`, which is on top of `tele-0167` and the gyn-0165 work.
- The shared sick-call player gained optional wording settings and a tray item that can be used on the belly. The IV line moved out of
  `casewound.js` so two tasks can share it. Skin, gynecological, telemedicine and dental grading, wording and records unchanged.
- To go live after Sam's approval: add `gi-0239` to `LIVE` (`src/catalog.js`), update `pulled_ui.py`, ship by PR. Merging also publishes the
  fourteen ADTMC pages (settled, D33) and the seven JTS guideline pages (settled, D34).

## 2026-12-22: 081-68W-0168 Treat Dental Emergencies built, waiting for Sam to play it (NOT live)

- Three patients (D31): A lost filling (temporary filling, routine visit), B infected wisdom tooth (antibiotic, evacuate now), C broken jaw with a
  knocked-out tooth (bleeding first, tooth in milk or saline, evacuate now). Instruction and Evaluation both work. `verified: false`; not in `LIVE`.
  Questions for Sam: end of D31.
- Reviewed by the medic trainer, compliance, consistency and code reviewers; fixes are in. Where a reviewer wanted a stricter rule without a clear
  source, it is noted for now and listed in D31 (questions 11-13).
- New in 3D: the patient opens his own mouth (`src/engine/casemouth.js`), with teeth, gums, tongue and what is wrong in it.
- Local branch `dental-0168`, on top of `tele-0167`, which is on top of the gyn-0165 work.
- The shared sick-call player gained optional settings (where an item counts, close-up screens, text cards in the reference pop-up). Skin,
  gynecological and telemedicine grading, wording and records unchanged.
- To go live after Sam's approval: add `dental-0168` to `LIVE` (`src/catalog.js`), update `pulled_ui.py`, ship by PR. Merging also publishes the
  two ADTMC dental pages, live or not (settled, D33).

## 2026-12-22: 081-68W-0167 Employ Telemedicine built, waiting for Sam to play it (NOT live)

- Three patients (D30): A routine rash (message with photos), B urgent leg wound (phone, Primary down), C emergent sepsis (phone now, two lines
  down). Instruction and Evaluation both work. `verified: false`; not in `LIVE`. Questions for Sam: end of D30.
- Local branch `tele-0167`, on top of the gyn-0165 work, so changes asked for there may carry over.
- The shared sick-call player can now take a task's own screens and reference book. Skin and gynecological grading, wording and records unchanged.
  One fix reaches them: in Instruction each new step now opens at its top instead of keeping the last step's scroll position.
- To go live after Sam's approval: add `tele-0167` to `LIVE` (`src/catalog.js`), update `pulled_ui.py`, ship by PR. Merging also publishes the
  seven guideline page images, live or not, which is settled (D34).

## 2026-12-22: 081-68W-0165 Gynecological Complaint built, waiting for Sam to play it (NOT live)

- Three patients (D29): A period cramps (I-3, self-care), B positive test with left-sided pain (I-2, Provider Now), C infection with a fever
  (I-4, Provider Now). Instruction and Evaluation both work. `verified: false`; not in `LIVE`.
- Reviewed by the medic trainer, compliance, consistency and code reviewers; fixes are in. Open questions for Sam: end of D29.
- Changes the live skin task will get when this ships (version 0.5.0; grading and saved records unchanged): why / still to do / what this means
  in Instruction, the learner's own order in the results, keyboard placement of items, his eyes and brows.
- To go live after Sam's approval: add `gyn-0165` to `LIVE` (`src/catalog.js`), update `pulled_ui.py`, ship by PR. Merging also publishes her
  model files and the I pages.
- Later: more findings to choose from in the note; a chaperone and provider who can be seen.

## 2026-12-16: 081-000-0037 Treat a Patient With Chest Injury shipped

- Live (v1, D21): left chest GSW, seal, tension after the seal, burp, needle decompression, circulation (not in shock), DD 1380.
- Refinement pass: other variants (a, c-f), shock/blood overlays, non-vented/wet/low-light overlays, geometric rib/angle/depth, SME pass.
- Next: 0120 Finger Thoracostomy (local drafts need the licensing wording fix before any of their text is pushed).

## 2026-12-16: 081-000-0125 Treat Massive Hemorrhage shipped

- Live: V1-V3 tourniquets (with conversion), V4 packing, V5 XSTAT or gauze, V6 neck, V7 axilla, V8 inguinal with improvised pressure device.
- From here the build follows `build-workflow.md` (v1 first, depth later). Next: batch 1, 0037 + 0120.
- v2: SAM JT, CRoC, JETT, CUF reposition overlay, low-light option; SME pass on gestures and tolerances; add the four extra error codes to the content doc and clear its pre-D20 non-C wording.

## 2026-12-16: 081-000-0238 IO rebuild shipped

- Live: humerus (both arms), proximal tibia, distal tibia; seeded variants, per-measure GO/NO-GO, hidden 3:00 timer, documentation entry.
- Shared pieces for the next ICTs: `src/engine/scoring.js`, `scenario.js`, `docentry.js`.
- Follow-ups: FAST1 sternal site; no IV-attempt tool; V3 burn and V4 wet/shivering visuals; D11 review of button-driven steps; step counter clipped at 390 px; side-by-side wording check against the CMC M10 PDFs before `verified: true`.
- Next: 0125 (ready to build, D19/D20), then 0037, 0120, 0122. 0120/0122 docs stay local until their wording fix.

## 2026-12-15: All-32-ICT build started (in progress)

Design `docs/superpowers/specs/2026-12-15-all-32-icts-design.md`; plan `docs/superpowers/plans/2026-12-15-all-32-icts.md`
(approach B: overlapping pipeline; sick-call ICTs use a case-based format, built with 0250 first).

- Content drafts in `content/` (DRAFT, not verified, nothing engineered): 081-000-0238 (IO rebuild), 081-000-0125,
  081-000-0037. Each has steps, physiology and scoring; 0238 and 0125 have had one compliance + consistency fix pass.
- Licensing (repo is public): committed content files hold step ids, own-words labels, scored facts and locators only;
  fuller working sequences live in git-ignored `sources-local/working/`. In-app step order that follows a
  card is acceptable with own-words labels + citation (D17 L1; non-commercial only).
- Per-ICT decision lists (Task C gate) before any engineering: 0238/0125 ruled (D18/D19); others pending their sheets.

**Where the 2026-12-15 drafts ended up** (the hour-by-hour handoff table that stood here is in git history):
| ICT | State |
|---|---|
| 0238 IO, 0125 Massive Hemorrhage, 0037 Chest Injury | Built and shipped 2026-12-16, switched off 2026-12-18 (D23). The code is kept. |
| 0120 Finger Thoracostomy | Draft local only. Needs a wording fix first (too close to the CPP card), then a consistency audit and its decision sheet (Q1, the local-authorization line). |
| 0122 Surgical Cric | Draft local only. Scoring (§10) unfinished, then compliance, consistency and its decision sheet. |
| 0049 TCCC, 0055 Triage | Blocked: CMC M11/M13 checklists and TCCC Supplement A not in hand. |

Cross-ICT decisions L1–L4 (licensing, scoring frame, 9-line, timer display): `content/cross-ict-sam-decisions.md`.
Lessons applied to every new draft: own-words labels + scored facts + locators only (repo public, CC BY-NC-ND);
order is NO-GO only where a source fixes it; list scoring couplings to unsourced values; TC 8-800: 85% line 2-49,
bands 2-51, retest 2-49/2-50, verbalization 2-34a + 2-44, 2-45c(1) don't worsen / (2) don't improve.

## 2026-12-15: D4 cleanup + Phase 1 source packs shipped

### Shipped
- **D4 catalog cleanup.**
  - IO is ICT 081-000-0238 "Place an Intraosseous Device" (id `io-0238`).
  - Tourniquet and needle decompression are Additional skills (Non-ICTs) with no task numbers (`skill-tourniquet`, `skill-ncd`).
  - NPA, IV and pelvic binder are retired; old names still resolve.
  - Old ids (`io-0237`, `tq-tfc`, `nd-ncd`) are mapped when read; stored records are never rewritten.
- **Orientation** is first-run onboarding only. It is not on the Dashboard, Help or Records.
- **Simulation Guide** button in every scenario. It pauses the clock and physiology, and graded runs record the paused time in the AAR.
- **D4 addendum and D15 behaviour:**
  - ICT-only lanes and ICT-named badges.
  - The validation tracker lists all 32 SL1 ICTs.
  - Additional skills give a practice record with no expiry.
  - "Sustain by" follows the ICTL frequency (IO = 6 months).
  - ICTL title typos are shown corrected.
  - The unsourced NCD "secure hub" step is removed from scoring.
- **Citations:**
  - Tourniquet: TCCC 2026 wording only (side-by-side).
  - NCD: cites §5a.
  - IO: cites the CMC Module 10 Skill Instructions and checklist. The "1–2 cm", 24 h dwell and "5 mm line" claims (manufacturer instructions only) are removed.
- **Phase 1 source packs** (`packs/`) for 081-000-0125, 0037, 0238 and 0049. They are AI-reviewed (librarian, master-trainer, compliance, consistency) and **pending human SME (Sam)**.
- **Decisions** D12 to D16 (D14 to D16 delegated by Sam on 2026-12-14). New sources: CPP Module 8, K9TCCC 2023, WHEC Exertional Heat Illness CPG (Jun 2024), and a TC 8-800 text extract (local only).

### Verification
- Build is a single offline file (2.30 MB).
- All 15 unit test files and the contract checks pass.
- Every Playwright file passes, plus an independent runtime check (52/52).
- Two test files fail for harness reasons that predate D4. Neither is a product issue:
  - `tests/auth_route.mjs`: the Node `playwright` package is not installed. `auth_route.py` covers the same checks and passes.
  - `tests/bug_misc.py`: the script never signs in through the stub and has a stale `/home/claude/tests` path. It needs `login_stub` and a path fix.

### For Sam
1. **Review the D14, D15 and D16 rulings** in `decisions.md`. I made these calls under your delegation, so change any you disagree with.
2. **Report the Deployed Medicine mislink.** The CMC Module 10 "EZ-IO (Humerus)" link serves the FAST1 sternal card file. Report it from a signed-in browser.
3. **Human SME pass on the packs.** They say "pending human SME" until you review them.
4. **Licensing.** TCCC and Deployed Medicine material is CC BY-NC-ND. If VITAL is ever paid or commercial, get a licensing review first. That covers the app's step logic as well as the docs.

### Next (Phase 1 build, not started)
- **IO rebuild (081-000-0238)**, from the pack gap list. It is still missing:
  - an identify-need phase;
  - a spike/prep step;
  - site selection (D14 0238-1);
  - a scored 3-minute timer;
  - a separate aspirate action.

  It also still has manufacturer-only needle selection (15/25/45 mm), unsourced "posteromedially" and "remove, use another bone" coaching, and SF 600 where CMC says DD 1380.
- **New standalone scenarios:** 081-000-0125, then 081-000-0037, then 081-000-0049 (standalone first, then the DA 7742 lane).
- **Pipeline for each:** scenario-author, then casualty-physiology-modeler, then assessment-designer, then compliance and consistency, then Sam, then sim-engineer, then qa-verifier. One ICT per unit of work, tests in small batches (machine has about 1 GB free RAM).
- **Open NEED SOURCE items** are listed in `sources.md` under "Not yet in hand".
