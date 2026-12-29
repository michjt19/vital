# VITAL page choices

What Sam said about each sample page, and where each one stands. One page at a time, in this order. Last updated 27 December 2026.

| Order | Page | Where it stands |
|---|---|---|
| 1 | Landing | **Done. Live since 26 December 2026** |
| 2 | Home | **Done. Live since 26 December 2026** |
| 3 | Results after a NO-GO | **Done. Live 27 December 2026** |
| 4 | Tasks | **Done. Live 27 December 2026** |
| 5 | Waiting for approval | **Done. Live 27 December 2026** |
| 6 | Task page | **Keep the previous page (Sam, 27 December 2026)** |

The order after Landing is a suggestion. Sam can change it.

## The big update: live 27 December 2026

michjt19/vital pull request 42. The stomach, gynecology, dental and telemedicine tasks passed their full tests; the skin task passed the test-and-results part. The live site matches the dev server.

- Start page: Privacy and Accessibility side by side at the bottom.
- Results page after an Evaluation (NO-GO and GO).
- Tasks page: tabs, status tags and the line under each title.
- The start page's header and footer on every signed-out page.
- Waiting for approval: the empty exam room.

Both open items are now closed (see "Practice what you missed" below).

## My training update: live 27 December 2026

michjt19/vital pull request 43. The live site matches the dev server.

- My training and its printed transcript: the same status words as Home and Tasks. Pictures: `New My training.png`, `New My training, phone.png`.
- The ready number no longer counts a task missed since its GO (Sam: "You decide"). The earlier GO stays on the record.
- Dates across the site: always month first, like December 23, 2026.

## Practice what you missed, Sign in and Request access: live 27 December 2026

michjt19/vital pull request 46. The live site matches the dev server.

- **Practice what you missed (Sam asked for it 27 December 2026).** After a NO-GO, the main button on Home, the task's own page and the results reruns only the steps that soldier missed on their last test, with the same patient, coached. Earlier steps are done for them and can be read under "What you know so far." It is saved as practice and never changes the NO-GO.
  - A test saved before VITAL recorded what was missed still says "Practice again" and opens the whole task.
  - After practicing, Home puts "Test again" first.
  - Pictures: `Practice what you missed, laptop.png`, `Practice what you missed, phone.png`
- **Contact (Sam, 27 December 2026):** "Questions? Contact the Site Administrator."
- **Menu name (Sam, 27 December 2026):** "Task catalog" stays.
- **Sign in and Request access (Sam, 27 December 2026: "You decide").** Claude picked sample 2, Just the form, and built it.
  - Why: the research says people skip decorative pictures, and that mood pictures and welcome lines are not good practice for a small site. Sam also finds repeated pictures repetitive. The exam room stays special to the waiting page.
  - Each empty field now says what is missing. Passwords have a Show button, and there is one password box instead of two. The slogans are gone.
  - The two password reset pages match.
  - The start page button says "Sign in" instead of "Log in," so every page uses the same words.
  - Pictures: `New Sign in and Request access.png`, `New Sign in and Request access, phone.png`

## Task page: Sam prefers the previous one (27 December 2026)

A new version was built in the dev server, with the start buttons at the top. Sam looked at it and said "I prefer the previous task page." It was taken out and never went live. Do not redesign it again unless Sam asks.

- **One change, Sam said yes (27 December 2026):** on phones only, the Start box comes first. Live with the practice lanes, 28 December 2026. Picture: `Task page on a phone, Start box first.png`

- Set-aside pictures: `New Task page, laptop.png`, `New Task page, after a NO-GO.png`, `New Task page, phone.png`

## For every page

- **Going live (Sam, 26 December 2026):** build everything in the dev server first, then do one big update. Nothing goes live until Sam says it is time.
- **Testing (Sam, 26 December 2026):** do not run the practice lane or ICT tests for page changes. Test only the pages that changed.
- **Wording (Sam, 26 December 2026):** "Training aid only" is off the whole site. Privacy and Accessibility links go at the bottom only.
- **Header and footer (Sam, 26 December 2026):** every signed-out page has the same header and footer as the start page. Privacy and accessibility felt like dead ends. The research agrees: contact, privacy and terms links belong on every page, and it named these two pages. The header button is Log in, except Request access on the sign-in page and Sign out while waiting for approval.
- **Dates:** standard style, month first, like December 23, 2026.
- **Patient picture:** Sam feels it is becoming repetitive across the site and left the call to Claude. Claude's call: keep it on Landing and in the simulator, and leave it off Home.

## 1. Landing

- **Likes:** the new sample landing page.
- **Does not like:** the section near the bottom, "Getting an account takes one short form." Remove it.
- **Built:** the sample without that section, on 26 December 2026. Sam approved it and it went live the same day (michjt19/vital pull request 37).
- **Small changes from the sample:** the last card still says "then go again," because VITAL has no way yet to practice only the missed steps. The blank for a contact is left out.
- **Pictures:** `reports/Landing page, laptop.png` and `reports/Landing page, phone.png`
- **The three steps (Sam, 29 December 2026):** the old pictures and the words under them ran together. Sam first picked "Computer screens on green" from the second set of samples, then changed it (below).
  - Liked phone screens on green, but not the phones: VITAL will mostly be used on computers.
  - Does not like: the same patient zoomed in three times, or plain signs with no pictures ("bland," "AI-ish").
  - Samples: `Landing steps, three choices.html`, `Landing steps, round two.html`
  - Later the same night: too much going on with the top picture and the panels together. Wants the top picture gone, the three steps worked in, and a livelier page.
  - Does not like: a laptop that plays real runs, or one wide panel beside two narrow ones.
  - **Picked "Screens in depth"** from five whole pages (`Landing page, five choices.html`), with the wording at the top to be reworked. Built on the dev server, not live. Sam turned down the first three wordings (`Landing page, wording choices.png`): "It needs to be professional and short. The highlight of VITAL." Sam would also like VITAL to cover every healthcare MOS and AOC one day, and wants the headline to highlight "this new approach to training ICTs." Chosen and live on 12/29/2026: "A new approach to ICT training."

## 2. Home

- **Asked for:** a few new variations, using the research and what VITAL has now.
- **Made:** four samples (Familiar, Patient first, Board, Calendar).
- **Shown on its own first:** Patient first. Its button now says "Practice again," because VITAL cannot practice only the missed steps yet.
- **What Sam said about Patient first:** asked to see another one, and was unsure about the patient picture.
- **Shown second:** a new sample called Next task. No patient. It shows the task's own picture, the four measures in one strip, the other tasks as tile cards, recent activity and this week.
- **What Sam said about Next task:** probably not a fan of a GO or NO-GO for each section at the top. Use one status per task.
- **Shown third:** a new sample called Tiles. Every task is a tile card, and the one that needs you next is the big one. One status per task.
- **What Sam said about Tiles:** asked to see another one. No other comment.
- **Shown fourth:** a new sample called Plain list. Where you stand is on the left, and what to do next is a plain list on the right. One status and one Practice button per task. No tile cards and no recent activity list, only the last run.
- **Sam's pick, 26 December 2026: Next task (the second one), with these changes:**
  - Keep the look of the top part, but remove the Assess, Treat, Disposition and Document GO and NO-GO strip.
  - The top part must be useful to each person. A missed task shows like the sample. Someone with no runs yet sees any task to start with.
  - Do not say "2 of 5 tasks are GO and current."
  - Remove the My training link above the dates. It is already in the menu on the left.
- **Built and live 26 December 2026** (michjt19/vital pull request 38). Sam approved it.
  - The top part picks one task from the person's own record, in this order: missed a test, past its sustain-by date, practiced but not tested, due soon, not started, GO.
  - No runs yet: a different task goes on top each day.
  - The heading over the cards now says "More tasks."
  - The readiness ring and the number boxes moved from Home to My training, so nothing is lost.
- **Pictures:** `reports/New Home, missed a task.png`, `New Home, no runs yet.png`, `New Home, practiced only.png`, `New Home, phone.png`

## 3. Results after a NO-GO

- **Likes:** the sample, as it is.
- **Built 26 December 2026, dev server only.** Differences from the sample: the button says "Practice again" because VITAL cannot practice only the missed steps yet; there are two more folded lines (the measures missed, and noted items); the small notice stays at the bottom. A GO uses the same layout.
- **Pictures:** `New Results, NO-GO.png`, `New Results, GO.png`, `New Results, phone.png`

## 4. Tasks

- **Likes:** the tile cards in the current version, as the list grows.
- **Likes in the sample:** the filter tabs at the top, and the NO-GO, Due soon and Not started indicators.
- **Made:** one sample that puts those together. Sam has not commented on it yet.
- **Fix at the same time:** a task passed before and missed later shows NO-GO on Home but still "GO · current" on the Tasks page. Make both say NO-GO. **Done** on the Tasks page and the task's own page. My training was fixed too, live 27 December 2026.
- **Built 26 December 2026, dev server only.** "Needs work" holds NO-GO, overdue, and practiced but not tested. The neediest tasks come first. The menu still says "Task catalog"; the sample said "Tasks."
- **Pictures:** `New Tasks.png`, `New Tasks, phone.png`

## 5. Waiting for approval

- **Does not like:** "What you sent" and "A person is checking it." Leave both out.
- **Asked for:** a couple of new variations.
- **Made:** three samples (Simple card, Empty exam room, What opens for you).
- **Sam's pick, 26 December 2026: Empty exam room.** Built the same night, dev server only.
- **Different from the sample:** the shared header and footer, month-first dates, and "VITAL does not email you about approval yet" (password resets do send an email, so the sample's line was not quite true). The "Signed in as" email line is gone, as in the sample.
- **Seeing it:** only an account that is not approved yet gets this page, so an approved account cannot open it.
- **Pictures:** `New Waiting for approval.png`, `New Waiting for approval, phone.png`, `Waiting for approval, three samples.png`
- **Contact:** "Site Administrator" (Sam, 27 December 2026). In the dev server.

## The look

All of these use VITAL's current look, improved. Sam's comments were about those samples. The four other looks from round 1 (Surgical Light, Bench, Signpost, Hands On) are set aside, and Sam has not commented on them.

## Where the samples are

- Round 1: `reports/VITAL sample screens.html`
- Round 2: `reports/VITAL sample screens 2.html`
