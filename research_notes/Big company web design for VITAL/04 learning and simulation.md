# Area 4: Learning and simulation

Researched 2026-12-25. "Observed" means I loaded the public page that day, signed out, in an automated test browser at 1440 x 900 (desktop) or 390 x 844 (phone). "In VITAL today" means I read the code on that date (branch `trauma-lane-coach`); I did not run the app. Nothing here is medical content.

**Short answer**

1. The biggest gain is the screen after a NO-GO: lead with what to fix, and make "practice the steps you missed" the main button.
2. Coaching should shrink as skill grows. Strong help is good for beginners and holds back experienced people (meta-analysis, 60 studies).
3. Feedback that explains beats feedback that only marks right or wrong.
4. Over a 3D scene, good tools keep the middle clear, put controls at the edges, and never make dragging the only way.
5. Streaks, badges and weekly goals: the evidence is mixed. Weekly goals look safest; the weak spot of a streak is the day it breaks. Finding 10 sets out both sides for the owner to decide.

---

## A. Before the run: how a lesson or practice item is introduced

### 1. One-screen start sheet, with Start always in reach

- **Where seen:** Microsoft Learn module page, https://learn.microsoft.com/en-us/training/modules/get-started-with-power-bi/ (**observed**, desktop and phone). Coursera course page, https://www.coursera.org/learn/learning-how-to-learn (**observed**).
- **How it looks:** Microsoft Learn: 912 px white card on a pale gray page. Title 32 px/600. One line under it: "21 min, Module, 6 Units". Then three learning objectives, one blue Start button (80 x 36 px), prerequisites, then the list of units, each with its own minutes (1, 3, 8, 5, 3, 1). The whole page is 1.5 screens tall. Main content appeared in 0.99 s. Coursera uses a 44 px title and a facts column: modules, rating, level, schedule.
- **How it works:** On the phone, Start becomes a full-width bar (390 x 36 px) pinned to the bottom, so the page can be long and the action never scrolls away. Unit rows are links, so a returning person can jump in.
- **Why it helps:** The 2025 INACSL prebriefing standard asks that, before a simulation, learners get expectations, objectives, agenda and logistics, and a structured orientation to the environment, including screen-based technology ([Prebriefing 2025](https://www.mtsac.edu/tech-health/hcrc/documents/Prebriefing2025.pdf), **tested/standard**). The pinned button itself is **observed** habit, not proven here.
- **When it fails:** Coursera also shows a discount banner and an open AI chat panel beside the course facts, so the facts compete with selling. A minute estimate that is wrong costs trust.
- **For VITAL:** Task page. In VITAL today the Start card sits in the right column, and below 980 px the page becomes one column, which puts Start after six other cards (conditions, cautions, procedure, kit, objectives, references). On phones, move Start up or pin it to the bottom. Add one facts line: steps, your last run, typical time. Time must come from real recorded runs, never a guess. **Both. Small** (time line: medium).

### 2. Two modes that behave differently, and say how

- **Where seen:** Body Interact, https://help.bodyinteract.com/body-interact-simulator-app/using-the-simulation/understand-performance-status/ (**documented**). AMBOSS question bank, as described by a university user guide, https://tech.medicine.wsu.edu/technology/amboss/study-in-amboss/ (**documented, third party**; AMBOSS's own help page refused automated access). Full Code scoring page, https://fullcodemedical.com/?p=3563 (**documented**, marked 2022).
- **How it looks:** Body Interact shows a live tally of priority actions in practice. It is absent in Evaluation Sessions. AMBOSS study mode offers tips and immediate feedback; its exam mode page lists only exam tools such as flagging and lab values.
- **How it works:** The difference is in the rules, not just a label. Full Code makes a third choice: asking for a hint never lowers the score, but hint use is logged where an educator can see it.
- **Why it helps:** Beginners need help and tests need honesty; findings 3 and 4 give the evidence. Industry agreement on the two-mode split is **documented** practice, not proof.
- **When it fails:** If the person cannot tell which mode they are in, a test feels broken or practice feels like a trap.
- **For VITAL:** Already right in principle. On the task page, replace the two short blurbs with a small side-by-side list: hints, feedback, clock, result, what is saved. In the simulation, keep a plain-word mode label visible the whole run. Consider recording hint use in Instruction as private information for the medic ("you used 3 hints, last time 6"). **Both. Small.**

---

## B. During the run: coaching and feedback

### 3. Help that shrinks as skill grows

- **Where seen:** Full Code offers difficulty from novice to expert, https://fullcodemedical.com/ (**observed** on its product page). Xbox guideline 109 recommends optional hints and markers when a player has made no progress for a while, https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109 (**documented**; page updated 2 Dec 2026 and now kept as an archive, with the live version on docs.xbox.com).
- **How it looks:** Levels in plain words, chosen before the run, changeable without penalty.
- **How it works:** Level 1 shows every cue. Level 2 shows the step and offers a hint on request. Level 3 shows nothing.
- **Why it helps (tested):** Meta-analysis, 60 experimental studies, 176 effect sizes, 5,924 people: low-knowledge learners did better with high assistance (d = 0.505); high-knowledge learners did better with low assistance (d = -0.428). The gain from helping beginners was larger than the gain from removing help for experts ([Tetzlaff et al. 2025](https://doi.org/10.1016/j.learninstruc.2025.102142); I read the abstract in the open-access paper).
- **When it fails:** Mostly classroom and multimedia tasks, so transfer to a hands-on simulator is an inference. Removing help too early hurts beginners more than keeping it hurts experts. When unsure, keep help on.
- **For VITAL:** In the simulation. Today, in the hands-on tasks, Instruction always highlights the correct tray item and drop zone, and hints are buttons. Add a second Instruction setting, "Hints when I ask", with highlights off until requested. The app may suggest it after a clean coached run; the medic chooses. The rule for suggesting must be written in the open, per the no-hidden-behavior rule, and is the owner's decision. **Both. Medium.**

### 4. Correct after the attempt in practice, hold everything to the end in a test

- **Where seen:** Full Code confirms an action with a short speech bubble from a staff member, over the scene (**observed** in the product animation on https://fullcodemedical.com/).
- **How it looks:** One line, near the person who acted, no score.
- **How it works:** The person finishes the movement, then gets one short correction.
- **Why it helps (tested, and the sources disagree):**
  - Feedback of any kind helps simulator skills: pooled effect 0.74 (95% CI 0.38 to 1.09). For beginners, feedback *after* the attempt looked better for retention than feedback *during* it ([Hatala et al. 2014](https://pubmed.ncbi.nlm.nih.gov/23712700/), abstract).
  - 30 beginners, 12 practice trials: both groups were equal at one week, but the "after" group did better when moved to a new task, and the "during" group got worse ([Walsh et al. 2009](https://bvbvf1.bib-bvb.de/vufind/PrimoRecord/cdi_proquest_miscellaneous_734256051), abstract).
  - Against: a trial with 32 beginners on another procedure found "during" better on checklist scores (found in search results only; **not verified** at source).
  - The 2025 INACSL debriefing standard says real-time feedback in skills training lets errors be corrected and supports skill ([Debriefing 2025](https://www.mtsac.edu/tech-health/hcrc/documents/Debriefing2025.pdf)).
- **When it fails:** Constant live correction can become a crutch. Holding back a correction also fails if the person then practices the mistake ten times.
- **For VITAL:** In Instruction, wait until the movement ends, then show one correction and let them redo that step. Avoid live "warmer, colder" cues while a hand is moving, except where the device itself would give that feel. Evaluation already stays silent until the end; keep it. **Both. Small** where the coach card already works this way, **medium** elsewhere.

### 5. One instruction at a time, pointing at the thing

- **Where seen:** Xbox guideline 109 examples: current objective on screen, button to show it again, markers on the target (**documented**). Game Accessibility Guidelines, https://gameaccessibilityguidelines.com/full-list/ (**documented**): let people recall controls and objectives during play (intermediate), let them move through prompts at their own pace (basic), do not rely on text alone (intermediate).
- **How it looks:** One sentence, plus a visible marker on the target. Progress in plain counts, such as "3 of 5".
- **How it works:** The marker disappears once the step is done. Asking again brings it back. Text never times out.
- **Why it helps (tested):** Cues that point to the relevant part of a picture improve learning: d = 0.38 across 29 experiments and 2,726 people ([Alpizar et al. 2020](https://rex.libraries.wsu.edu/esploro/outputs/journalArticle/A-meta-analysis-of-signaling-principle-in/99900601052901842), abstract). An older review found the effect works best for people with little prior knowledge, which fits finding 3. A secondary summary of a 2018 review says *flashing* cues did not help (**not verified** at source).
- **When it fails:** Color-only highlights fail people with color vision differences (basic-level guideline). Several highlights at once point at nothing.
- **For VITAL:** The coach card, highlight ring and "Show me" already do much of this. Improve the highlight with a second signal, such as a small arrow or label, not color alone. In Evaluation, let the medic reopen the task, conditions and standards at any time, without steps. **Both. Small.**

### 6. Teach the camera at the moment it is needed

- **Where seen:** Google's model-viewer, https://modelviewer.dev/ (**observed**: a small white hand appears over the 3D spacesuit) and its [reference data](https://raw.githubusercontent.com/google/model-viewer/master/packages/modelviewer.dev/data/docs.json) (**documented**).
- **How it looks:** A hand icon about 30 px tall that sways while the model turns with it. No text box, no overlay.
- **How it works:** It appears after 3,000 ms without interaction, moves the model as if a finger were dragging it, and vanishes at the first touch. A static style exists for people who prefer less motion.
- **Why it helps:** Showing beats telling up front. In a test with 70 people and four phone apps, those who read a first-run tutorial were not faster (93 s against 85 s) or more successful (91% against 94%), neither difference significant, and rated tasks *harder* (4.92 against 5.49 of 7, p = 0.047) ([Nielsen Norman Group 2020](https://www.nngroup.com/articles/mobile-tutorials/), **tested**).
- **When it fails:** The two sources pull in different directions. The NN/g test covered simple apps and still-image cards. Xbox guideline 109 says complex games do need tutorials, that they should be interactive and open to revisit any time, and that a static list of controls is not enough. A 3D simulator is closer to a game.
- **For VITAL:** Show a drag hint once, on the first run in a scene, after a few seconds without camera movement; no motion if reduced motion is on. Separately: decision D4 says the simulator orientation is offered once and never replayed. That runs against the Xbox guidance. The controls list and the Simulation Guide reduce the gap. **Owner's choice** whether to reopen D4. **Both. Small.**

---

## C. After the run: debrief, results, trying again

### 7. Fix-first debrief: result, why, what to fix, what went well, everything else

- **Where seen:** Body Interact report, https://bodyinteract.com/blog/bodyinteract-ai-simulation-feedback-report/ (**documented**, 21 Oct 2025): summary, what happened, what you did well, what to improve next time. Its endings page, https://help.bodyinteract.com/?p=547 (**documented**), names one of four plain reasons a run ended: goal reached, critical mistake, time up, ended by you. Its help site also says a failed run gives up to three hints, each naming a first-priority action that was missed (seen in search results; the page itself returned an error, so **not verified** directly).
- **How it looks:** Result word, one-sentence reason, then a short list, with full detail behind a further step.
- **How it works:** The reason comes before the numbers. Hints are capped, so the person leaves with something they can remember.
- **Why it helps (tested):** Debriefs improved performance by about 25% on average, d = 0.67, 46 samples, 2,136 people ([Tannenbaum and Cerasoli 2013](https://pubmed.ncbi.nlm.nih.gov/23516804/), abstract). People can do it alone: 50 residents improved equally with a video-assisted self-debrief or an instructor (p = .58) (Boet et al. 2011, abstract found through search). That matters because VITAL has no instructor in the room. The 2025 INACSL standard accepts technology-led debriefs, and asks that they be structured, tied to objectives and observed behavior, unbiased, and psychologically safe.
- **When it fails:** A secondary summary says guided debriefs work about three times better than unguided ones (**not verified**), so structure matters. INACSL also says no single method is proven best. Capping the list must not hide misses: show the full count.
- **For VITAL:** After a run. The trauma lane review already does this well ("What made it a NO-GO", other missed steps, every step folded away). The hands-on task review does not: after the verdict come the confidence question, statistics, measures, timers, a full step table, an error log, objectives and safety text, and the buttons sit at the bottom. Reuse the lane layout there. After a NO-GO, the main button is "Retry evaluation"; make it **"Practice the steps you missed"**, with retry second. The code can already start a coached run on chosen steps (used after a failed knowledge check). Place the buttons under the short list. **Both. Medium**, and the strongest change in these notes.

### 8. Explain each miss in three short parts

- **Where seen:** Full Code advertises a detailed debrief for each case (**observed** on its product page). Point-by-point score explanations are listed in its plans (seen in a search extract, **not verified** on the page).
- **How it looks:** One card per miss: what happened, why it matters, what to do next time.
- **How it works:** The first line comes from the run ("at 01:42, ..."); the other two are fixed, approved text for that step.
- **Why it helps (tested):** In computer-based lessons (40 studies, 70 effect sizes), explanations had a larger effect (0.49) than showing the correct answer (0.32), and simply marking right or wrong did almost nothing (0.05) ([Van der Kleij et al. 2015](https://people.acer.org/en/publications/effects-of-feedback-in-a-computer-based-learning-environment-on-s/); figures from abstracts and secondary summaries, not the full paper).
- **When it fails:** Mostly school and university subjects, not physical procedures. Long explanations go unread.
- **For VITAL:** Today the task debrief adds an explanation only for critical errors and NO-GO items; other errors show only a step name and an error title. Show the existing approved coaching text for every miss. Where none exists, leave it blank and send it through content review; do not write new medical text for the sake of the layout. **Both. Small** in code, **medium** if text is missing.

### 9. A timeline that puts the patient's state beside each action

- **Where seen:** Body Interact, https://help.bodyinteract.com/body-interact-simulator-app/using-the-simulation/understand-timeline/ (**observed**, including its published screenshot).
- **How it looks:** Six vital signs in a strip at the top. Below, one row per action, time as mm:ss at the right, tinted green, orange or gray by priority, with the priority also written in words. Some rows carry a "Detail" button.
- **How it works:** Filter by priority. Untreated conditions appear as rows of their own, so what was *not* done has a place in time.
- **Why it helps:** INACSL asks for feedback based on observable behavior, which a timed list gives. The same standard found no conclusive evidence that video playback improves results. So a text timeline is the sensible choice; a 3D replay would cost much more with no proven gain. That last step is my **inference**.
- **When it fails:** In a long run the list becomes a log nobody reads. Color alone is not enough.
- **For VITAL:** Practice lane review first, since a patient who changes over time makes the timeline worth having. Show vitals only at moments the medic checked or acted, and show missed steps as outlined "not done" rows. Keep it folded under the fix-first list. Needs older records to load without the extra data. **Both. Medium.** For single-skill tasks: **not a fit**, the step list is enough.

### 10. Streaks, badges and weekly goals: what the evidence says (owner's choice)

- **Where seen:** Microsoft Learn shows XP on every module and quiz (700 XP and 200 XP, a small gray tag, **observed**). Brilliant shows a path of round steps with later ones grayed out, https://brilliant.org/courses/logic-deduction/ (**observed**, desktop and phone). Duolingo's streak, https://blog.duolingo.com/improving-the-streak (**documented**, Nov 2020).
- **How it looks:** In VITAL today, Home has a "Training habits" card: day streak with a flame, a weekly ring with a goal the medic sets (1 to 7 runs), seven badges, and a line saying these track habit only and do not measure clinical competence. The decision log keeps it.
- **How it works in VITAL:** The streak counts consecutive days with a finished run and is still alive if the last one was yesterday. After one full missed day it reads 0.
- **For:**
  - Duolingo separated the streak from the daily goal, so one lesson kept it alive. In its A/B test, 14-day return rose 3.3% and people on a streak rose 10.5% (**tested**, company's own data).
  - Across learning studies, game elements had small positive effects on knowledge (g = 0.49), which held up in the stricter studies, and on motivation (g = 0.36), which held up less well ([Sailer and Homner 2020](https://link.springer.com/article/10.1007/s10648-019-09498-w), abstract).
  - In health professions education, 44 studies: game elements increased use of the material and sometimes learning, with no negative outcomes reported ([Van Gaalen et al. 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC8041684/)).
- **Against:**
  - Seven studies: seeing a *broken* streak lowers later engagement compared with an unbroken one, more so when people blame themselves; letting them repair it softens the effect ([Silverman and Barasch 2023](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions), abstract).
  - Duolingo reports a cost: fewer people reached their daily goal after the change. The streak rewards showing up, not learning.
  - A review of health-professions trials rated the evidence low or very low quality ([Gentry et al. 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6458534/)).
  - I found **no** study of streaks for soldiers or for practicing adult professionals doing short skills refreshers.
- **On weekly goals:** Goals with a little built-in slack worked best in a step-count study of about 270 people: next-day recovery after a miss was 55% with two weekly skips, against 37% with a strict seven-day goal ([UCLA summary of Sharif and Shu, 2019](https://anderson-review.ucla.edu/emergency-reserves/), **tested**, walking rather than learning). A goal of a few runs a week already has slack. Spacing practice over time also has direct support (finding 11).
- **When it fails:** When the number becomes the point, or when a flame sits near GO / NO-GO and reads as skill.
- **For VITAL:** Home. Options, all the **owner's choice**: (a) keep as is; (b) keep the streak but soften the break, for example show "12 active days this month" or the best streak instead of a bare 0; (c) lead with the weekly goal and make the streak a smaller line; (d) let each medic hide the card. The evidence leans toward (b) or (c), not toward removal. Keep the "habit only" sentence in every case. Never send guilt messages. **Both. Small.**

### 11. "Try again" that spaces practice, not just repeats it

- **Where seen:** Khan Academy moves a skill down a level when someone misses it in a later mixed check, and an exercise score of 70 to 99% earns "Familiar" ([help article](https://support.khanacademy.org/hc/tr/articles/5548760867853), **documented**, read through search results because the page refused automated access). Khan's site says its practice experience will change in 2027 (**observed** banner), so treat its details as temporary.
- **How it looks:** Named states, not a percentage alone. A skill can go stale, and the page says so plainly.
- **How it works:** Two choices after a miss: practice the weak part now, and meet it again later.
- **Why it helps (tested):** Across simulation studies, practice spread over time had a pooled effect of 0.66 on skills (6 studies), and a range of difficulty 0.68 (20 studies) ([Cook et al. 2013](https://pubmed.ncbi.nlm.nih.gov/22938677/), abstract). One randomized trial found monthly refreshers beat every 3, 6 or 12 months for one resuscitation skill ([2018](https://pubmed.ncbi.nlm.nih.gov/30391370/), abstract).
- **When it fails:** The spacing trials are small, results differ by skill, and not every skill faded less with spacing. An interval invented by the app would look like doctrine.
- **For VITAL:** After a NO-GO, add one line: "This task will stay at the top of your Home page until you get a GO." On Home, order "next recommended task" by missed, then due soonest, and say why it was chosen. Use only the due dates VITAL already has; do not add new intervals without an approved source. **Both. Small to medium.**

---

## D. Controls over a full-screen 3D scene

### 12. Keep the middle clear; camera controls bottom right; actions near the thumb

- **Where seen:** Google Maps, https://www.google.com/maps/@38.8895,-77.0353,17z (**observed**, desktop and phone). Google Earth, https://earth.google.com/web/ (**observed**). Full Code phone app picture (**observed**).
- **How it looks:** Maps fills the whole window (1440 x 900). Search is a 392 px wide pill at top left. Zoom, location and imagery sit in the bottom right corner; zoom buttons are 29 x 29 px with an 8 px corner radius and a soft shadow (`0 1px 2px` plus `0 1px 3px 1px`). Everything floats on white, so it reads over any map. Earth puts round buttons of about 40 px in the same corner: person view, 2D/3D, compass, zoom out, zoom in. Full Code keeps vitals and people at the top, tabs down the left edge, and four round buttons in a bottom pill, leaving the patient uncovered.
- **How it works:** Motion is short: color 0.16 s, panels 0.2 s ease-out. Keyboard focus shows a 2 px ring. On the phone the same corner is kept and panels become cards at the top.
- **Why it helps:** Placement is widely shared habit, **not tested** evidence that I found. The benefit of visible buttons is firmer: see finding 13.
- **When it fails:** On first open, Google Earth stacked a promotion window, a pointing tip and three red dots over the globe. That is a clear example of what to avoid. Maps' 29 px buttons pass the 24 px WCAG 2.2 minimum but are small for a gloved or cold hand; game guidance asks for large, well-spaced controls.
- **For VITAL:** Today: status bar on top (56 px, 52 px on a phone), coach card bottom left (up to 520 px wide), tray along the bottom. Add a small bottom-right group: zoom in, zoom out, recenter, 44 px each, raised above the tray. Let the coach card fold to one line so it never covers the working area on a phone, where it is now nearly full width. **Both. Small to medium.** For Direction B, white floating controls over a full-window scene are a strong, calm look, and near no past rejection.

### 13. Dragging is never the only way

- **Where seen:** WCAG 2.2, success criterion 2.5.7, level AA, https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html (**standard**). Game Accessibility Guidelines: do not *require* drag, swipe or combined actions (**documented**, intermediate).
- **How it looks:** The item lifts and stays marked after a tap; possible targets get an outline and a name.
- **How it works:** Tap the item, then tap where it goes. Map-like views get direction buttons. The standard says keyboard support alone does not satisfy this rule; it must work with a single tap or click. Google's own map viewer distinguishes page scroll from map movement: inside another page, one finger scrolls the page and two fingers move the map; full-window, one finger moves the map ([Google Maps docs](https://developers.google.com/maps/documentation/javascript/interaction), **documented**).
- **Why it helps:** It is a requirement in WCAG 2.2 AA. VITAL's stated floor is 2.1 AA, where 2.5.7 does not apply, but 2.1 does require keyboard operation.
- **When it fails:** Where the drag *is* the skill, such as winding or pulling, the standard allows it as essential. Use that exception narrowly.
- **For VITAL:** The sick-call tasks already offer drag, tap-then-tap and keyboard. The hands-on tasks' control list describes only dragging for kit, and the tray buttons are labeled "Drag ...". Bring the sick-call method to every hands-on task, plus on-screen turn and zoom buttons. Scoring must be identical either way. I did not test each task, so check first. **Both. Medium to large**, with the highest accessibility value.

### 14. Loading and slow devices: picture first, honest progress, gentle step-down

- **Where seen:** Sketchfab viewer, https://sketchfab.com/3d-models/skull-downloadable-1a9db900738d44298b0bc59f68123393 (**observed**, page and embedded viewer). Google Earth (**observed**). model-viewer (**documented**).
- **How it looks:** Sketchfab's embedded viewer shows a still picture of the model with a 100 px round play button before any 3D loads (first main content at 0.98 s). When 3D could not start in my test browser, the picture stayed and a small panel said something went wrong, with a link to a fix. Earth shows the globe and a percentage in a slim bottom bar, having downloaded at least 25 MB.
- **How it works:** model-viewer shows a poster until the model is ready, a thin progress bar at the top, and lowers drawing resolution on its own when the picture gets choppy, down to half scale by default.
- **Why it helps:** The person sees the right thing immediately and is never left with a blank screen. **Observed and documented** practice; I did not find a controlled test for 3D.
- **When it fails:** A poster that looks ready but ignores clicks is worse than a loader. Quality that drops without a word breaks VITAL's no-hidden-behavior rule.
- **For VITAL:** The lanes already show a loading percentage, and the app reports a lost 3D view. Add: (1) use the task picture as the poster while the scene loads; (2) if 3D cannot start, keep the picture and offer the written steps and knowledge check instead of a dead end; (3) today low quality is a manual setting, so offer it when frames stay slow: "Graphics look slow on this device. Lower detail?" with one button. Never change timing or tolerances with it. **Both. Medium.**

### 15. Readable overlays, real pause, no forced motion

- **Where seen:** Xbox guidelines [101](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101) (text) and [117](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117) (motion), **documented**, archived copies updated 2 Dec 2026. Game Accessibility Guidelines (**documented**).
- **How it looks:** On a PC at 1080p, game text at least 18 px tall by default, scalable to 200%, lines under 80 characters, 1.5 line spacing, a solid or adjustable backing behind text over a scene.
- **How it works:** People can stop anything that moves or updates by itself, turn off automatic camera moves and shake, set camera sensitivity, and replay instructions. Captions for all important speech, switched on before any sound plays. Controls can be remapped (basic level).
- **Why it helps:** Expert consensus with input from disabled players, not controlled trials. The motion and contrast points overlap with WCAG.
- **When it fails:** 18 px everywhere would crowd a phone. Treat it as the target for instructions, not for every label.
- **For VITAL:** In the simulation, per the stylesheet: coach text is 16 px (good), hint buttons 13 px, tray names 12 px, references 12 px, and status labels fall to 10 px on phones. Raise the smallest to at least 12 px, tray names to 13 or 14 px, and add a "Larger text" setting for the simulation. The Simulation Guide already pauses the clock and patient, which is better than most. Check that automatic camera moves are instant when reduced motion is on, and that every spoken line has text. **Both. Small to medium.**

---

## E. Where sources disagree

| Question | One side | Other side | How to use it |
|---|---|---|---|
| Correct during or after? | After: better retention and transfer for beginners (Hatala; Walsh, n = 30) | During: one trial (n = 32) and INACSL's note on real-time error correction | After each attempt in Instruction, at the end in Evaluation |
| Tutorial or not? | NN/g: no benefit in simple apps (n = 70) | Xbox: interactive and always available for games | Short hint in the scene, plus a list one tap away |
| Can people debrief alone? | Boet: as good as an instructor (n = 50) | Summary of Tannenbaum: guided is much stronger (not verified) | Alone is fine if the page is structured |
| Streaks? | Duolingo test: more return visits | Broken streaks lower engagement | Owner's choice; soften the break |

## F. Seen and not a fit

- **Locked paths** (Brilliant's grayed-out steps): an experienced medic must be able to open any task. Not a fit.
- **XP for each page** (Microsoft Learn): points mean nothing next to GO / NO-GO. Not a fit.
- **Donation or sales banners inside learning pages:** Khan Academy's donation block, notice and cookie box filled the first screen of both a unit page and an exercise page, and the page jumped as it loaded (layout shift 0.97 and 0.67, where 0.1 or less counts as good). VITAL lesson: nothing gets inserted above the task after load.
- **Unsourced result claims** (Oxford Medical Simulation's home page shows three large percentages, one without a source link, **observed**). Not a fit; VITAL must not claim outcomes.
- **3D replay of the run:** no proven gain for the cost (finding 9).

## The five changes I would make first

1. **Rebuild the hands-on task debrief as fix-first**, using the lane review as the model, with "Practice the steps you missed" as the main button after a NO-GO. (Findings 7 and 8. Medium.)
2. **Put Start within reach on phones** on the task page, and add the one-line facts. (Finding 1. Small.)
3. **Tap-then-tap for every drag, plus 44 px zoom, turn and recenter buttons.** (Findings 12 and 13. Medium to large.)
4. **Add "Hints when I ask" to Instruction**, so experienced medics are not over-helped. Needs the owner's decision on the rule. (Finding 3. Medium.)
5. **Raise the smallest simulation text and give highlights a second signal besides color.** (Findings 5 and 15. Small.)

Separate, for the owner to decide: the streak options in finding 10, and whether to reopen the no-replay rule for the orientation in finding 6.

## What I could not verify

- **Working simulator screens.** Body Interact, Full Code and Oxford Medical Simulation were seen only through public pages and published pictures. SimX, UbiSim, Osmosis, LinkedIn Learning, Codecademy, Figma and Flight Simulator were not examined.
- **Khan Academy's lesson and exercise screens** never appeared below the banners. How it scores hints is not verified.
- **AMBOSS and Khan help pages** refused automated access (403). I used a university guide and search extracts, and did not try to get around the block.
- **Body Interact's three-hint rule** comes from a search extract; the page returned an error.
- **Research papers:** I read abstracts for most. I read text from the two INACSL standards and the opening pages of Tetzlaff 2025. Hatala, Walsh, Cook, Tannenbaum, Boet, Van der Kleij, Sailer and Silverman are abstract or summary level only.
- **Sketchfab's normal running controls:** my test browser has no real graphics hardware, so I saw its failure state, not the live viewer. Google Maps' "use two fingers" message was not confirmed word for word.
- **Real frame rates or load times on barracks laptops and Wi-Fi.** All load times came from one fast connection, one visit each.
- **VITAL itself** was read as code, not run. Confirm the drag-only and phone-layout points on a real phone before building.
