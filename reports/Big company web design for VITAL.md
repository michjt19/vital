# Fix the basics, then choose VITAL's look

*25 December 2026. For the owner of VITAL. About ten minutes to read.*

## The short answer

**The best sites win by being clear, not by being clever.** They show one obvious next step, a picture of the real product, plain words, honest messages and light pages. Most of that suits a small training site. The big-company showpieces, such as scroll-driven animation and rotating panels, do not.

VITAL already gets a lot right. **Two faults are confirmed and should be fixed first: the search box loses letters, and the Enter key does nothing on Log in.** After those, the most valuable change for training is the screen after a NO-GO: lead with what to fix, and make "Practice the steps you missed" the main button.

Every change in the ranked table works with today's look or a new one, so you can start before choosing. If you want a new look, **I recommend Surgical Light, with Bench as the runner-up**. Compare both with an improved version of today's look, in front of a few medics, before you commit. No look or change here has been tested with medics yet.

**How strong is the evidence?** Each idea carries one of these labels:

| Label | Meaning |
|---|---|
| Proven | Published research measured it with people |
| Standard | A published accessibility or security rule asks for it |
| Guidance | A company or expert body advises it, without showing a test |
| Habit | Many sites do it; I found no proof that it helps |

## Eight ideas the best sites share

### 1. One clear next step

GOV.UK Notify, Stripe and Linear each put one filled button in the first screen and make other choices quieter. GOV.UK advises that button text should match the action ([GOV.UK](https://design-system.service.gov.uk/patterns/start-using-a-service/)). In one small test, 6 of 8 people pressed a vague "Get started" button just to learn what was on offer ([NN/g](https://www.nngroup.com/articles/get-started/)).

- **Evidence:** guidance, plus one small test.
- **For VITAL:** "Request access" is already an honest label, and Home already picks one next task. Add a line saying why that task was picked.

### 2. The real product, not decoration

[Linear](https://linear.app/) and [Notion](https://www.notion.com/) show their working screen near the top. The [British Red Cross](https://www.redcross.org.uk/first-aid/learn-first-aid) shows hands giving first aid. Eye tracking found that people study pictures that carry information and skip filler ([NN/g](https://www.nngroup.com/articles/photos-as-web-content/)).

- **Evidence:** proven, but from 2010 and with no sample size given.
- **For VITAL:** the landing page shows a patient but not what a medic does there. Show a real practice run: the patient, the status display and one coach message.

### 3. Main places stay in view

On phones, [VA.gov](https://www.va.gov/) writes the word "Menu" on its menu button. On laptops, [GitHub](https://github.com/microsoft/vscode/issues) keeps a side menu with words, as VITAL does. In a study of 179 people, 57% used a fully hidden phone menu, against 86% when some links stayed visible ([NN/g](https://www.nngroup.com/articles/hamburger-menus/)).

- **Evidence:** proven, but from 2016. People know the menu icon better now.
- **For VITAL:** keep the laptop side menu. On phones, show the main links with words.

### 4. Say what went wrong, and what happens next

When a form has mistakes, GOV.UK lists them all at the top, links each one to its field and repeats it there ([GOV.UK](https://design-system.service.gov.uk/components/error-summary/)). After a form is sent, its rules require a page saying what happens next, when, and who to contact ([GOV.UK](https://design-system.service.gov.uk/patterns/confirmation-pages/)).

- **Evidence:** guidance from long public-service use.
- **For VITAL:** Register and Waiting for approval both fall short.

### 5. Status in words and shapes, used sparingly

IBM combines a symbol, a shape, a color and a word for each status ([IBM](https://carbondesignsystem.com/patterns/status-indicator-pattern/)). GOV.UK keeps finished items plain and colors only what still needs work ([GOV.UK](https://design-system.service.gov.uk/components/task-list/)). About 1 in 12 men have trouble telling some colors apart, most often red and green ([National Eye Institute](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/color-blindness)).

- **Evidence:** standard. Color must never be the only signal ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)).
- **For VITAL:** you already print the words, which meets the rule. Adding a shape and a different fill makes GO and NO-GO quicker to tell apart.

### 6. List tools arrive when the list is long

Airbnb and GitHub use filters to manage very long lists. VA.gov says filters are not for a short list of about 10 to 20 ([VA.gov](https://design.va.gov/components/search-filter)).

- **Evidence:** guidance. No study gives a tested number.
- **For VITAL:** with 5 tasks, a sensible order is enough. My estimate is to add group headings at about 12 tasks, and one row of status filters with counts once you pass about 20.

### 7. Help while practicing, explain afterward

[Body Interact](https://help.bodyinteract.com/body-interact-simulator-app/using-the-simulation/understand-performance-status/), a virtual-patient trainer, shows a running tally in practice and hides it in evaluation. In a review of computer-based lessons, explaining a mistake had a clear effect (0.49), while only marking it right or wrong had almost none (0.05) ([Van der Kleij and others](https://people.acer.org/en/publications/effects-of-feedback-in-a-computer-based-learning-environment-on-s/)). For scale, 0.2 is usually called small and 0.5 medium. A review of 60 studies found that strong help is good for beginners and can hold back experienced people ([Tetzlaff and others](https://doi.org/10.1016/j.learninstruc.2025.102142)).

- **Evidence:** proven, but mostly in school-type lessons, not hands-on skills.
- **For VITAL:** Instruction and Evaluation are the right split. The weak spot is the review afterward.

### 8. Light, quick and easy to read

The [GOV.UK](https://www.gov.uk/) home page downloaded at least 193 KB. Apple's [AirPods Pro](https://www.apple.com/airpods-pro/) page downloaded at least 17.8 MB, about 90 times more. Sites made for reading use 16 to 19 pixel text, and the U.S. government's design system sets 16 as its minimum ([USWDS](https://designsystem.digital.gov/components/typography/)). Movement is short: about 0.1 to 0.3 seconds.

- **Evidence:** guidance for text size, habit for exact animation times.
- **For VITAL:** about 85% of the text-size settings in the code are under 16 pixels. The log-in page also downloads the whole 3D engine, about 1 MB after compression.

## Problems found on VITAL's own pages

"Confirmed" means the built page was opened in a browser and used. "Not run" means the problem was read in the code and still needs a check on screen.

| Problem | Page | Status |
|---|---|---|
| Typing "dental" in search leaves only "d", and the page jumps to Tasks. Typing from the Tasks page itself works | Home, My training | **Confirmed** |
| Pressing Enter after the password does nothing | Log in | **Confirmed** |
| Readiness appears three times: ring, sentence and first tile | Home | **Confirmed** |
| No date sent, time estimate or contact. No approval email is sent (deferred on purpose, per the setup notes) | Waiting for approval | **Confirmed** |
| Enter probably fails here too, because the fields are not in a real form | Register, Reset password | Not run |
| Any gap gives only "All fields are required.", without saying which one | Register | Not run |
| The review buttons come last, and "Retry evaluation" leads | After a NO-GO on a hands-on task | Not run |
| Start comes after six other cards | Task page on a phone | Not run |
| GO green and NO-GO red are almost equally dark (1.01 to 1), so only the hue and the word separate them | Wherever status appears | Not run; calculated from the color codes |
| Field outlines are faint: 1.72 to 1 on white, where the standard asks for 3 to 1 if the outline is what marks the field ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)) | Forms | Not run; calculated from the color codes |
| Some hands-on tasks describe dragging as the only way to use kit | In the simulation | Not run |
| Pop-up messages vanish after 4.2 seconds | Signed-in pages | Not run |

## What to change, in order

Do the rows from top to bottom. Small means hours, medium a day or two, large longer. **All 15 suit both directions**, improving today's look or adopting a new one, except where row 10 notes otherwise.

| # | Page | What changes | Why | Evidence | Effort |
|---|---|---|---|---|---|
| 1 | Every signed-in page | Search keeps every letter, wherever you start typing | It is broken today | Confirmed fault | Small |
| 2 | Log in, Register, Reset | Make each a real form, so Enter works and password managers can fill and save | Browsers and screen readers rely on real forms ([web.dev](https://web.dev/articles/sign-in-form-best-practices)) | Confirmed fault on Log in; guidance | Small |
| 3 | Wherever status appears | NO-GO: solid red block, white text, X. GO: pale green, dark text, check mark. Always with the word | Readable without relying on hue | Standard (word); guidance (shape and fill) | Small |
| 4 | After a run, hands-on tasks | Result, reason, what to fix, then details folded away. After a NO-GO, lead with "Practice the steps you missed". Use only text already approved | Explaining beats marking (idea 7). Your lane review already has this layout | Proven for explaining; guidance for layout | Medium |
| 5 | Home | Say readiness once: "0 of 5 tasks GO and current". Say why the next task was picked | Three copies of one number crowd out the next step | Guidance | Small |
| 6 | Waiting, Register, Landing | Three steps: request sent (with date), administrator review, log in. Add a contact | People need to know what happens next (idea 4) | Guidance | Small |
| 7 | Log in, Register, Reset | Add a Show button and drop the second password box. Keep the password rule in view. Name every missing field | Federal password guidance supports showing the password ([NIST](https://pages.nist.gov/800-63-4/sp800-63b/authenticators)) | Standard and guidance | Medium |
| 8 | Task page, phone | Keep Start pinned at the bottom of the screen | [Microsoft Learn](https://learn.microsoft.com/en-us/training/modules/get-started-with-power-bi/) does this on phones | Habit | Small |
| 9 | Signed-in pages, phone | Show Home, Tasks and My training as links with words, plus Practice lanes once live. The rest go under "Menu" | Hidden links get used less (idea 3) | Proven for visible links; top or bottom is habit | Medium |
| 10 | Task page, coach messages, review, forms | Instructions at 16 to 18 pixels, in lines of about 66 characters. Darker field outlines (today's look only; the new looks already have them) | Easier to read on a phone or a dim screen | Guidance (text); standard (outlines) | Small to medium |
| 11 | Landing | Picture of a real practice run. A headline that says what VITAL is. "Request access" as the filled button, "Log in" at top right | A newcomer cannot see inside without an account | Proven but old (picture); guidance (rest) | Medium |
| 12 | Tasks, My training | Order by what needs attention. Shorter cards on phones. Put "Sustain by" next to status. Offer "Clear search" when nothing matches | Helps at 5 tasks and matters more at 32 | Guidance | Small |
| 13 | In the simulation | A tap way to do every drag, plus buttons to turn and zoom | The newest accessibility standard asks for it ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)); your current target does not | Standard | Medium to large |
| 14 | Instruction mode | An optional "Hints when I ask" setting | Constant help can hold back experienced medics (idea 7) | Proven, mostly outside hands-on training | Medium |
| 15 | Loading | A true progress bar and "Try again" on single tasks. Later, load the 3D engine only when a task page opens | After about 10 seconds, people need to see progress ([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)) | Proven (bar); guidance (split) | Small, then large |

## What to leave alone, and what not to copy

**Leave alone.** These already match good practice:

- the "Prototype. This is not an official U.S. government website." strip
- the "Request access" wording and the privacy paragraph
- log-in messages that never reveal who has an account
- labels above the fields
- the side menu on laptops
- the light background
- silence during Evaluation
- the trauma lane review layout
- the way Settings saves

**Do not copy.** A big company doing something is not proof. In a 2026 check of one million home pages, 95.9% had accessibility faults a computer could detect ([WebAIM](https://webaim.org/projects/million/)). Skip these:

- **Pages that take over scrolling.** Most people in one study were at least mildly disoriented ([NN/g](https://www.nngroup.com/articles/scrolljacking-101/)).
- **Rotating panels.** On one university site, about 1% of home page visitors clicked them ([Runyon](https://erikrunyon.com/2013/01/carousel-interaction-stats/)).
- **Pop-ups on arrival.** They repeatedly frustrated people in testing ([NN/g](https://www.nngroup.com/articles/popups/)).
- **Anything that looks official.** The government banner is only for government sites ([USWDS](https://designsystem.digital.gov/components/banner/)). Avoid flags, seals and a navy bar across the top.
- **Unit logos, user counts and claims about results.** They could suggest endorsement or proof that VITAL does not have.
- **Locked lessons and points.** An experienced medic should be able to open any task.

## Improve today's look, or choose one of four new ones

**Improving today's look** keeps the warm off-white, white cards and gold accent. It adds larger reading text, darker outlines, smaller corners, fewer shadows, clearer GO and NO-GO blocks, and pictures of the real simulation. It is the cheapest and safest route. Its weakness is that it can look like other sites: [Vercel's home page](https://vercel.com/) measured nearly the same mix of off-white, black rounded buttons and tight headlines. The cure is to lead with what only VITAL has: the 3D patient, the named tasks and a two-word verdict.

**The four new looks** all keep the training-aid wording and the prototype strip. Each is a medium job to mock up and a large one to roll out across the site.

| | Signpost | Bench | Hands On | Surgical Light |
|---|---|---|---|---|
| **Idea** | A well-signed hospital | A precise measuring instrument | The patient fills the page | A dim, calm room with the light on the patient |
| **What you would see** | White pages, one solid color panel per section, large plain headings | Cool gray, thin lines, a 32-mark scale showing every task | Edge-to-edge pictures, tall narrow headlines, square corners | Deep teal around one bright panel that holds all the reading |
| **Strongest on** | Finding things | Tasks, My training | Landing page | Landing page, simulation |
| **Main risk** | Five section colors is a lot, and some look alike to color-blind users | Cold, dense for a new user, and the scale would look mostly empty while only 5 tasks exist | Heaviest to load, and looks cheap if the pictures are weak | Teal is common in health, and large dark areas can look heavy on weak screens |
| **Past rejection it comes near** | Cartoon or playful, if the icons get cute | Generic dashboard | Military styling, if it shows uniforms or flags | Playful, only if corners and wording go soft |

**My recommendation is Surgical Light.** It puts the 3D patient, the one thing no other site has, at the center. The simulation and the pages around it would feel like one place. Reading text stays dark on light, which research favors for most people ([NN/g](https://www.nngroup.com/articles/dark-mode/)). It also needs no new photography.

**Choose Bench instead** if tracking records matters more to you than the first impression. Do not blend looks, because each depends on repeating one idea.

This is a judgment, not a finding. I found no study linking a site's style to how well people learn from it. A quick check would help: show each landing page to about five medics for five seconds. Then ask what the site is for, whether it looks official, and what they would press.

## Decisions only you can make

**Streaks and badges on Home.** You chose to keep these, and the evidence is mixed.

- **For:** when Duolingo made its streak easier to keep, 14-day return rose 3.3% ([Duolingo](https://blog.duolingo.com/improving-the-streak), its own data). A review of 44 health-education studies found that game features increased use, with no harm reported ([Van Gaalen and others](https://pmc.ncbi.nlm.nih.gov/articles/PMC8041684/)).
- **Against:** seven studies found that seeing a broken streak lowers later activity compared with an unbroken one. Letting people repair it softens the effect ([Silverman and Barasch](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions)). Duty and field time could break streaks often. I found no study with soldiers.
- **Options:** keep the card as is; show "12 active days this month" in place of a bare zero; lead with the weekly goal; or let each medic hide the card. The evidence leans toward softening the break, not toward removal. Keep the "habit only" sentence in every case.

| Decision | What to weigh | My suggestion |
|---|---|---|
| Which look? | See the section above | Mock up Surgical Light and Bench beside an improved version of today's look |
| What do people waiting for approval see? | A promised time that is missed is worse than none. An approval email needs an email service | Name a contact now. State a time only if you will keep it. Decide on email later |
| Shortest password: 12 or 15? | NIST asks for 15 when a password is the only check ([NIST](https://pages.nist.gov/800-63-4/sp800-63b/authenticators)). My reading is that this is good practice for a prototype, not a rule | Raise it to 15, or write down why 12 stands |
| When may VITAL suggest fewer hints? | The rule must be visible, not hidden | Let the medic choose, and suggest it after one clean coached run |
| Replay the simulator orientation? | Decision D4 says it is offered once. Microsoft's game guidance says tutorials should be open to revisit ([Xbox](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109)) | Reopen D4 only if new users get stuck |
| Landing headline and lead button | "Request access" should lead if most visitors are new, but there is no visitor data | Try a headline such as "Practice 68W tasks on a 3D patient", after your usual wording review |

## Limits of this research

- **Medics were not involved.** Most of the testing cited comes from shoppers, students and the general public.
- **Most of VITAL was read as code, not used.** Only the four confirmed items were checked on screen. Speed, screen readers and real phones were not tested.
- **Some sites refused the automated visit,** including Oscar Health, One Medical, Mayo Clinic and Tesla. Nothing is claimed about them. Signed-in pages at other companies were not seen either.
- **Several studies were read only as summaries.** These include the feedback, coaching and streak research. Treat their numbers as direction, not as a forecast for VITAL.
- **Download sizes come from single visits** on one fast connection. Barracks Wi-Fi and laptop ages are unknown.
- **Anything about 32 tasks is an estimate,** because only 5 exist today.
- **The law and the target differ.** Federal accessibility law (Section 508) still points to an older version of the web standard, WCAG 2.0 ([U.S. Access Board](https://www.access-board.gov/ict/)). Your target, 2.1 AA, is already higher. Row 13 borrows from the newer 2.2.
