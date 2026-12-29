# Area 1: Front doors (landing pages, menus, headlines, buttons, trust, footers, scroll stories)

Captured 2026-12-25 with an automated Chromium browser at 1440 x 900 (desktop) and 390 x 844 (phone), US English. Everything marked **Observed** comes from those captures. Load figures are one run each from one fast connection, so use them for rough comparison only. "KB" is a lower limit (only files that report their size are counted). Apple and Microsoft were showing holiday content.

Labels: **Observed** (seen or measured here), **Documented** (the company's own guidance), **Tested** (published research or a standard), **Opinion** (advice with no data).

**Refused the automated visit (HTTP 403), so not studied:** hioscar.com, onemedical.com, tesla.com, mayoclinic.org. No attempt was made to get around this. nhs.uk, GOV.UK Notify and the NIH All of Us researcher site were used instead for health, public-service and gated access. nike.com was not tried.

Current VITAL facts below were read from `ict-sim-engine/engine/template.html` and `src/main.js` on the same day.

### Measurements at a glance

| Page (URL) | First-screen headline | Words | Size / weight | Main actions in the opening area | Top bar | Stays on scroll? | Main content painted (LCP) | KB at least |
|---|---|---|---|---|---|---|---|---|
| [Apple home](https://www.apple.com/) | Seasonal gift line | 4 | 56px / 600 | 1 | 44px, 11 items | Yes | 1.1 s | 1,710 |
| [AirPods Pro](https://www.apple.com/airpods-pro/) | Claim about noise cancelling | 7 | 64px / 600 | 1 (price + Buy) | 44px, then a 52px product bar | Product bar stays | 1.1 s | 17,757 |
| [Stripe](https://stripe.com/) | What it does for revenue | 6, plus a gray second sentence at the same size | 48px / 300 | 2 | 76px, 5 items + 2 | No | 1.1 s | 1,739 |
| [Linear](https://linear.app/) | What teams do in it | 8 | 44px / 590 | 2 | 73px, 6 items + 2 | Yes | 3.9 s | 1,849 |
| [Notion](https://www.notion.com/) | Shared brain metaphor | 8 | 80px / 500 | 2 | 64px, 6 items + 2 | Yes | 0.9 s | 2,007 |
| [Google Workspace](https://workspace.google.com/) | "Better way to work" claim | 5 | 54px / 700 | 1 | 64px, 6 items + 4 | Yes | 1.8 s | 10,252 |
| [Microsoft](https://www.microsoft.com/en-us/) | Welcome line | 5 | 62px / 500 | Question box + 3 chips | 54px, 9 items + 4 | No (static) | 5.3 s | 7,247 |
| [VA.gov](https://www.va.gov/) | Welcome line | 3 | 60px / 400 | Search + button + text link | 64px, 4 items + 2 | Yes | 1.4 s | 2,066 |
| [GOV.UK](https://www.gov.uk/) | Best place to find services | 9 | 64px / 700 | Search only | 62px, Menu + search | No (static) | 0.7 s | 193 |
| [NHS](https://www.nhs.uk/) | Find information and services | 10 | 43px / 600 | 2 link cards | 128px, 5 items + search + account | No (static) | 3.0 s | 628 |
| [GOV.UK Notify](https://www.notifications.service.gov.uk/) | Send emails, texts and letters | 9 | 48px / 700 | 1 button + text link | 121px, 4 items + Sign in | No (static) | 1.6 s | 125 |

Phone headline sizes (**Observed**): Stripe 34px, Linear 24px, VA 39px, Notify 32px. That is 55% to 71% of the desktop size.

[Airbnb](https://www.airbnb.com/) also loaded, but its home page is a search tool with no marketing headline (the H1 is hidden), so it is left out of the table.

---

## Question 1. What do first screens share, and where do they differ?

### Takeaway
The best first screens share four things: a headline of 3 to 10 words, one clear main button, one picture or search box, and a glimpse of the next section. They differ by job. Companies selling a product show the product; public services show a search box; famous brands can get away with a vague line that a small site cannot.

### Cited Findings

> **1. A short headline that says what you can do here**
> - **Where seen:** Notify, Linear, GOV.UK, NHS, Stripe home pages. Observed (table above).
> - **How it looks:** 3 to 10 words, middle value 7, one or two lines on desktop (GOV.UK runs to three), 43 to 80px. Weight ranges from 300 (Stripe) to 700 (Notify), so heavy type is a choice, not a rule. One short supporting sentence follows on Notion, Google and Notify; Linear has none.
> - **How it works:** Static text, present at first paint. The strongest ones start with a verb or name the task: Notify's names the three things it sends; Linear's names three things teams do in it. The weakest are the welcome lines at Microsoft and VA, which only work because visitors already know the name.
> - **Why it helps:** **Tested:** dwell-time data from 205,873 pages shows the first 10 seconds decide whether people stay ([NN/g, 2011, reporting a 2010 Microsoft Research study](https://www.nngroup.com/articles/how-long-do-users-stay-on-web-pages/)). Old, but very large. **Opinion (expert guidance, 2024):** state plainly what the site does and replace generic welcome lines ([NN/g homepage principles](https://www.nngroup.com/articles/homepage-design-principles/)). No controlled test was found for an ideal word count; "10 words or fewer" is [agency advice](https://www.dreamhost.com/blog/homepage-hero-design/), not evidence.
> - **When it fails:** Slogans copied from famous brands. "The better way to work" tells a stranger nothing without the Google logo.
> - **For VITAL:** Landing. Today's headline ("More practice between hands-on sessions", 5 words) gives a benefit but not what the thing is; the sentence below does that job. Test a version that names the thing, for example "Practice 68W tasks on a 3D patient", and keep the current line as support. Wording needs compliance review and Sam's approval. **Both.** Effort: small.

> **2. One filled button, one quiet way in, and a label that names the next step**
> - **Where seen:** Notify, Notion, Stripe, Linear, VA. Observed.
> - **How it looks:** Button heights cluster at 44 to 49px (Apple 44, Notion 44, Stripe 48, Google 48, Notify 49). The main one is filled. The second is an outline, a pale fill, or plain text: Notify writes its sign-in as a sentence for people who have used it before. Gaps between buttons are about 8 to 12px. On phones, Stripe and Notify stretch buttons to full width (358 to 360 x 44px).
> - **How it works:** The first button starts the newcomer's path. Returning users find sign-in or their account in the top right corner on Stripe, Linear, Notion, VA, NHS, Notify, Microsoft, Airbnb and All of Us. Linear and VA keep it visible on phones too.
> - **Why it helps:** **Documented:** GOV.UK says button text should match the action, and a second action should be a link, not a second button ([start page pattern](https://design-system.service.gov.uk/patterns/start-using-a-service/)). **Tested, small samples:** vague "Get Started" labels sent people into sign-up before they understood the service; 6 of 8 users in one test clicked it just to learn what was offered ([NN/g, 2017](https://www.nngroup.com/articles/get-started/)).
> - **When it fails:** Sources disagree with practice here: Stripe, Linear and Google still use "Get started" in 2026. They have huge traffic and known names; a small site should follow the test, not the habit.
> - **For VITAL:** Landing. "Request access" is already a good, honest label. But "Log in" is the filled button and "Request access" is the quiet one, and the top bar holds only Privacy and Accessibility. Put "Log in" in the top right bar and as a short text link under the button, and make "Request access" the filled button, since a first-time visitor is who the page is explaining things to. Keep the existing button IDs. **Both.** Effort: small. (Assumes most landing visitors are new; there is no visitor data to confirm it.)

> **3. Let the next section show at the bottom of the first screen**
> - **Where seen:** 9 of the 11 pages in the table. Observed.
> - **How it looks:** At 900px tall, the opening area ends early: Apple's at 736px, Notify's at 503px, Stripe's at about 760px. Linear and Notion let their product window run off the bottom edge. The exceptions are VA (full-screen photo with a down-arrow button that scrolls) and the AirPods page (full-screen product).
> - **How it works:** No script. Cut-off content tells people there is more.
> - **Why it helps:** **Tested:** eye tracking with 120 people and more than 130,000 fixations: 57% of viewing time was above the fold and 74% within the first two screens ([NN/g, 2018](https://www.nngroup.com/articles/scrolling-and-attention/); measured on 1920 x 1080 screens). The same article warns about "false floors", where a page looks finished when it is not.
> - **When it fails:** Full-height openings on laptops with short screens. Also anything inserted above the headline: GOV.UK and NHS cookie banners took 324px and 329px here, and both pages scored about 0.23 for layout shift (the banner as cause is an inference).
> - **For VITAL:** Landing. This is already right: the style sheet sets the opening area to at least 430px, so "How it works" should show below it on a laptop (worked out from the code, not captured). Leave the height alone. Rule to keep: headline, who it is for, both ways in, and the start of "How it works" all visible on a 1366 x 768 laptop. **Both.** Effort: small (a check).

> **4. A light opening that loads its one picture first**
> - **Where seen:** Notify (at least 125 KB) and GOV.UK (193 KB) against Google Workspace (10.2 MB), Microsoft (7.2 MB) and the AirPods page (17.8 MB). Observed.
> - **How it looks:** Notify and GOV.UK use one typeface, flat color and at most a few simple drawings, with no transitions at all. Microsoft's main content took 5.3 s to paint and the page jumped heavily while loading (layout shift 1.10; Google's "good" limit is 0.1, a figure recalled, not looked up here).
> - **How it works:** The picture in view is requested at once; everything below waits.
> - **Why it helps:** **Documented:** never lazy-load the largest first-screen image, because it always adds delay; mark it high priority instead ([web.dev, updated 2025](https://web.dev/articles/optimize-lcp)).
> - **When it fails:** Marking many images high priority cancels the benefit (same source).
> - **For VITAL:** Landing. The patient picture is small (27 KB, good) but is marked `loading="lazy"` although it sits in the opening area on desktop. Remove that and add `fetchpriority="high"`. Check first that signed-in users, who never see this page, do not then download it for nothing. **Both.** Effort: small.

### Inferences
- The picture in the opening area does one of three jobs: product (Linear, Notion, AirPods, Notify), mood (Stripe's color ribbon, VA's flags), or nothing (GOV.UK). Only the first explains anything to a newcomer.
- Welcome lines and mood pictures are signs of fame, not of good practice. VITAL has no such fame to lean on.

### Gaps
- No controlled test of headline length or opening-area height was found that would apply to a small training site.
- No VITAL visitor data exists here to say how many landing visitors are new.

---

## Question 2. How do menus and navigation bars work?

### Takeaway
Bars are short (44 to 76px on commercial sites) with 4 to 11 plain-word items. Six of the eleven pages keep a bar on screen while scrolling (counting the AirPods product bar). Of the four public-service sites, only VA does. Good menus open on click, are real buttons, and close with Escape. Hiding main links behind an icon measurably hurts.

### Cited Findings

> **5. A short, plain bar; make it stick only if people need it mid-page**
> - **Where seen:** Sticks: Apple home, AirPods product bar, Notion, Linear, Google, VA. Does not: Stripe, GOV.UK, NHS, Notify, Microsoft. Observed.
> - **How it looks:** 44 to 76px, text about 12 to 15px on commercial sites and 16 to 19px on public services. Notion's bar gains a hairline and its button turns from gray to black once you scroll. The AirPods page swaps the 44px site bar for a 52px product bar: product name on the left, four section links with the current one underlined, and Buy on the right.
> - **How it works:** `position: sticky` or `fixed`, solid or near-solid background.
> - **Why it helps:** **Opinion (NN/g guidance, no numbers, 2021):** keep it small, opaque and nearly motionless, and ask whether you need it at all ([sticky headers](https://www.nngroup.com/articles/sticky-headers/)).
> - **When it fails:** It takes space from small screens, and can cover the item that has keyboard focus, which WCAG 2.2 (2.4.11, level AA) addresses. That requirement is from memory, not checked in this session.
> - **For VITAL:** Landing: leave the bar non-sticky; the page is short (opening, three steps, one notice). Task page: borrow the product bar idea, a slim bar with the task name and "Start Instruction" / "Start Evaluation" that appears only when the main buttons have scrolled out of view. Skip it if those buttons rarely leave the screen. **Both.** Effort: small to medium.

> **6. Menus that open on click, are real buttons, and close with Escape**
> - **Where seen:** Stripe, Apple, GOV.UK, Notion, Linear. Observed by keyboard test: on all five, Enter opened the menu and set `aria-expanded` to true, and Escape closed it with focus back on the button. On four of them, Tab then moved to the first link inside. (Notion moved focus to a link, but it was not clear whether it was inside the menu. VA could not be tested; see the end.)
> - **How it looks:** Stripe's Products menu is one wide panel (about 1,262 x 762px) in 5 columns, 33 links, each with a name and an explanation of a few words, while the page behind blurs. GOV.UK's opens in the page and pushes content down instead of covering it. Focus rings: Stripe 3px, Apple 2px, Notion 2px, Linear 1px.
> - **How it works:** A `<button aria-expanded>` controls a plain list of links. Apple gives the word and the arrow separate jobs: the word goes to the page, a separate button opens the menu.
> - **Why it helps:** **Tested (standard pattern):** this matches the W3C disclosure navigation example, which also advises against the ARIA `menu` role for site links ([W3C APG](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/)).
> - **When it fails:** Big panels are for sites with dozens of products. On a site with seven or eight destinations they add a step for nothing.
> - **For VITAL:** A big menu is **not a fit**. Do take the behavior: check that the phone menu, the account menu and any "more" panel all use a real button, `aria-expanded`, Escape to close, and focus back on the button. The phone menu button already carries `aria-expanded`; Escape and focus return were not checked. **Both.** Effort: small.

> **7. On phones, keep the few important links visible and write the word "Menu"**
> - **Where seen:** VA (icon plus the word "Menu", with Sign in beside it), Notify (the word "Menu" with a small arrow, opening in place and pushing the page down), Linear (Log in and Sign up stay beside the icon). Stripe uses a bare 40 x 40px icon. Observed.
> - **How it looks:** VA's open menu is a full-height white sheet with 48px rows and a gold focus ring on the button, which now shows an X.
> - **How it works:** Tap to open, tap again to close; the button changes its icon and state.
> - **Why it helps:** **Tested:** 179 people on 6 live sites. Hidden menus cut discoverability by more than 20%. On phones, 57% used a fully hidden menu against 86% when some links stayed visible, and tasks took 15% longer when hidden. With four or fewer main links, the advice is to show them all ([NN/g, 2016](https://www.nngroup.com/articles/hamburger-menus/)). Ten years old: people know the icon better now, and no newer test of this size was found.
> - **When it fails:** More than about five links do not fit across a phone.
> - **For VITAL:** Every signed-in page on a phone. VITAL's side menu hides behind an icon with no visible word, and the main group has exactly four links: Home, Tasks, My training, Practice lanes. Show those four in a row on phones, with Help, Settings and About under "Menu". Not inside the simulation, which needs the whole screen. **Both.** Effort: medium. At minimum, add the word "Menu" (small).

### Inferences
- Sticky bars go with long pages and something to buy. Short, task-first public pages mostly skip them. VITAL is closer to the second group.
- Public-service pages run with no transitions at all (GOV.UK, NHS, Notify measured zero); commercial ones use 0.1 to 0.3 s. Little motion is a respectable choice, not a missing feature.

### Gaps
- No strong recent study of sticky versus non-sticky bars was found.

---

## Question 3. How do they show a complex product in seconds?

### Takeaway
The clearest pattern is the plainest: a real screen of the product, large, in the first view, then one screen per idea. Scroll-driven 3D shows are beautiful, heavy, and tested badly for people who came to do something.

### Cited Findings

> **8. Show the real screen, built as live page content**
> - **Where seen:** Linear, Notion, Notify. Observed.
> - **How it looks:** Linear puts a 1,320px wide app window straight under the headline (starting at 553px down the page), cropped by the bottom of the screen. Notion frames its editor in a 1,252px panel with 16px or so corners and types into it by itself. Notify draws a very simple browser frame with only the few parts that matter: one message box, highlighted fields, one Save button.
> - **How it works:** Linear's window is real page elements, not a picture (its toolbar buttons showed up as real buttons in the measurements), so it stays sharp at any size. On phones Linear shrinks the whole thing to about 67%, which leaves some labels at 8 to 10px, too small to read. Notify's phone page stays light at 120 KB.
> - **Why it helps:** **Tested:** eye tracking found people study pictures that carry information and skip decorative ones ([NN/g, 2010](https://www.nngroup.com/articles/photos-as-web-content/); old, sample size not stated). In a 2016 test, users trusted cleaning companies that showed people at work over ones that showed only clean rooms ([NN/g](https://www.nngroup.com/articles/trustworthy-design/)).
> - **When it fails:** Full-density screens shrunk onto a phone; staged screens that do not match the real product; fake controls that take keyboard focus.
> - **For VITAL:** Landing. Today the picture is a seated patient with a blood pressure cuff and no interface around it, so a newcomer sees a figure but not what they would do (a judgment, not tested). Replace or join it with a true, simplified view of a practice run: patient, status display and one coach card. Use a compressed still from the real app (separate crop for phones), not the live 3D scene. Any task text shown must be already-approved wording. **Both**; in direction B it can be the whole opening area. Effort: medium.

> **9. One screen per step, not one paragraph per step**
> - **Where seen:** Notify (each feature: short heading, one or two sentences, one small drawing beside it), Linear (four labeled boxes joined by arrows: intake, plan, build, review), Stripe (feature cards that each hold a small working picture). Observed.
> - **How it looks:** Notify: 27px heading, 19px text, two columns 465px wide with a 30px gap, stacking on phones. Linear: four boxes about 288 x 64px in one row with thin arrows between them.
> - **How it works:** Static. The order and arrows carry the story, so nothing depends on animation.
> - **Why it helps:** **Opinion (NN/g 2024):** show samples of actual content instead of generic descriptions ([homepage principles](https://www.nngroup.com/articles/homepage-design-principles/)). No direct test of step pictures was found.
> - **When it fails:** Small pictures full of unreadable text.
> - **For VITAL:** Landing, "How it works". Keep the three steps and words (Learn it, Test yourself, Fix what you missed), and give each one a tight crop of the real screen: a coach message, the same scene with no hints, one line from the debrief. Those three crops explain coached versus tested better than any sentence. Reuse them in Help. **Both.** Effort: medium.

> **10. Scroll-driven product show**
> - **Where seen:** Apple's AirPods Pro page. Observed.
> - **How it looks:** 32 screens tall (29,104px), 16 videos, at least 17.8 MB, headings of 64 to 96px, usually one idea per screen.
> - **How it works:** Pictures and video change as you scroll. With "reduce motion" switched on, the opening animation starts stopped with a Play button instead of a Pause button, and the page still loaded 16 videos and at least 13.5 MB. In two captures, product pictures were solid black shapes 0.7 s after a scroll; that may be a limit of the automated browser, but it shows how much has to go right.
> - **Why it helps:** It sells desire for an object people cannot touch. No evidence was found that it teaches better.
> - **When it fails:** **Tested, sample size not given:** most participants were at least mildly disoriented by pages that take over scrolling; task-focused users were frustrated, and phones were worse ([NN/g, 2023](https://www.nngroup.com/articles/scrolljacking-101/)). Text that waits for scrolling to appear also annoyed people, and the advice is to limit such effects on serious sites, medical included ([NN/g, 2017](https://www.nngroup.com/articles/scroll-animations/)).
> - **For VITAL:** **Not a fit**, in A or B. The real 3D scene is one click away for approved users, and the extra weight would land on barracks Wi-Fi. If direction B wants one moment of motion, use a short clip that plays only when pressed. Effort avoided: large.

### Inferences
- A small "try one step without an account" demo would be the strongest possible explanation, because access is gated and newcomers cannot see the product. None of the captured pages offered one, so it has no observed or tested support here. It is a large job; decide after findings 8 and 9 ship.

### Gaps
- No measured comparison of still, video, and interactive demo for understanding was found.

---

## Question 4. How do serious and gated sites earn trust and explain the wait?

### Takeaway
They say who it is for in the first screen, say what happens after you ask and how long it takes, state plainly what the site is not, and offer facts a visitor can check. Hype is absent.

### Cited Findings

> **11. Say who may join, what happens next, and how long it takes**
> - **Where seen:** [GOV.UK Notify](https://www.notifications.service.gov.uk/), its [who can use it](https://www.notifications.service.gov.uk/features/who-can-use-notify) and [trial mode](https://www.notifications.service.gov.uk/features/trial-mode) pages; [NIH All of Us registration](https://www.researchallofus.org/register/). Home page and one registration screen observed; the rest documented by those pages.
> - **How it looks:** Notify puts eligibility in the 24px sentence right under the headline, before the button. All of Us opens registration with a check: is your institution already covered? It offers a search box, a "not listed" button and the full list.
> - **How it works:** Notify lets people in at once with limits (messages only to yourself and your team, 50 emails a day), then a short list of tasks and a request to go live, answered within one working day, with the reason for the check stated. All of Us gives a time for each step (for example 10 to 20 minutes for identity check), says its team replies to agreement requests within two weeks, and points people who are not eligible to public material they can use now.
> - **Why it helps:** **Documented:** GOV.UK says to state up front what users need and roughly how long it takes ([start page](https://design-system.service.gov.uk/patterns/start-using-a-service/)). **Tested, small sample:** hiding terms loses people; one user left a site after 35 seconds because rates were not shown ([NN/g, 2016](https://www.nngroup.com/articles/trustworthy-design/)).
> - **When it fails:** Promising a time nobody keeps. Long eligibility rules on the first page; GOV.UK says to ask those inside the service.
> - **For VITAL:** Landing already says who it is for and that an administrator approves accounts, which is good. Missing: how long, and what happens after. Add a short three-line "What happens when you ask" near the button and on Register: you send the form, an administrator checks it, you come back and log in. On Waiting for approval, show those same three steps with step 2 marked, the date the request was sent, how they will find out, and something useful to do now (controls guide, privacy details). **The time is a Sam decision: no figure exists in the source, so none should be written until he sets one.** If no email is sent on approval, say so. **Both.** Effort: small; medium if an approval email is added.

> **12. Say what this is, and what it is not, on every public page**
> - **Where seen:** VA.gov (official-site strip at the very top, 26px tall, then a red crisis-line bar), All of Us (footer line saying it is for research and gives no medical advice), GOV.UK services (alpha or beta banner). Observed and documented.
> - **How it looks:** One line, small text, above or inside the header.
> - **How it works:** Same place on every page; plain text, not a pop-up, no dismissing.
> - **Why it helps:** **Documented:** the US design system says never to use the official flag strip on non-government domains or on test sites ([USWDS banner](https://designsystem.digital.gov/components/banner/)). GOV.UK requires a phase banner until a service passes its live assessment, and since July 2026 no longer puts the feedback link inside it ([phase banner](https://design-system.service.gov.uk/components/phase-banner/)). Neither page gives test results.
> - **When it fails:** Repeated so loudly it becomes wallpaper, or worded so it sounds official.
> - **For VITAL:** The strip "Prototype. This is not an official U.S. government website." is exactly right. Keep it, and never add a flag, seal or crest beside it, in either direction. One improvement: give testers a "Report a problem" link in Help or the footer, not in the strip. **Both.** Effort: small.

> **13. Facts that can be checked, instead of praise**
> - **Where seen:** Notify shows two plain numbers for who uses it (1,786 organisations, 13,278 services on the day) with a link to the full list, then real prices. Stripe shows a strip of customer logos and a live figure. Observed.
> - **How it looks:** Notify: big black numeral, 19px label under it, no icons, no boxes.
> - **How it works:** The link to the list lets a doubter verify it.
> - **Why it helps:** **Tested, small sample:** four things held up as trust factors: design quality, openness, complete and current content, and links to the outside world; typos hurt ([NN/g, 2016](https://www.nngroup.com/articles/trustworthy-design/)). **Tested, 2002, 2,684 people:** 46.1% judged credibility partly by appearance ([trade press report](https://clickz.com/study-for-site-cred-looks-matter/56564/); original paper not read). A companion study reportedly found health and finance experts cared more about the information itself ([Consumer Reports PDF](https://advocacy.consumerreports.org/wp-content/uploads/2013/05/expert-vs-online-consumers.pdf); from a search summary, not read in full).
> - **When it fails:** Logos imply endorsement. User counts look weak when small.
> - **For VITAL:** Unit logos, quotes and user counts are **not a fit** (they would suggest endorsement). Do use facts that are true and checkable: 32 Individual Critical Tasks, the public sources each task follows with edition dates, who builds it, what data is stored, date last updated. Put two or three on the landing page as plain numbers or a short list, with a link to a public sources page. **Both.** Effort: small to medium. Source names and dates must come from the project's own source register.

> **14. A ruled index in place of a wall of cards**
> - **Where seen:** VA.gov home, "Top pages". Observed.
> - **How it looks:** Three columns. Each item has a thin line on top, a small number (13px), a 24px medium-weight title and one 16px line of gray text saying what you can do there. No box, shadow, icon or badge. Background is a warm near-white, rgb(254, 253, 252); text rgb(24, 24, 24). Rows are about 182px apart.
> - **How it works:** Each item links to one task, titled with the user's word for it. Shown on the page directly, not inside a menu.
> - **Why it helps:** **Opinion (NN/g 2024):** lead with top tasks and use specific labels ([homepage principles](https://www.nngroup.com/articles/homepage-design-principles/)). No test of ruled lists against cards was found; this is a judgment about looks and calm.
> - **When it fails:** Numbers imply an order or a rank. Use them only when they mean something.
> - **For VITAL:** Tasks page and "How it works". This answers a past complaint (dashboards made of identical cards and badges) and already matches VITAL's warm palette. Try the 32 tasks as a ruled index with task name, one-line summary and current GO / NO-GO status in words. Use the real task number or none, never a made-up 01 to 32. **B** as a full restyle, **A** for "How it works" alone. Effort: medium.

> **15. A small footer that catches people who did not find it above**
> - **Where seen:** Stripe 1,299px tall with 91 links; Apple 996px, 78 links; VA 803px, 88; GOV.UK 843px, 34; Linear 467px, 43; Notion 396px, 47. Observed.
> - **How it looks:** Four to six labeled groups of small text (12px at Apple, 16px at VA).
> - **How it works:** Repeats the main links, then legal, privacy, accessibility, contact.
> - **Why it helps:** **Opinion with some study observations (NN/g, 2019):** people go to the footer on purpose for contact and policy links, or as a last resort; contact, privacy and terms belong on every site ([footers](https://www.nngroup.com/articles/footers/)).
> - **When it fails:** A giant footer on a tiny site looks like padding.
> - **For VITAL:** Landing, privacy and accessibility pages. Today the landing page ends with the training-aid notice, and Privacy and Accessibility sit in the top bar. Add one slim footer row under the notice: About, Help, Privacy, Accessibility, Contact, last updated. That also frees the top right for "Log in" (finding 2). Needs a contact route Sam is willing to publish. **Both.** Effort: small.

### Inferences
- VITAL is already open about its limits on the landing page. The gap is the explanation of the wait, not the disclaimer.

### Gaps
- No study was found on how waiting-for-approval pages affect people coming back.
- The share of people who mention design when judging **health** sites specifically (often given as about 42%) could not be confirmed.

---

## Question 5. What does the evidence say about carousels, autoplay, scroll takeover, opening size and headline clarity?

### Takeaway
Carousels, autoplay and scroll takeover all have more evidence against than for, though several famous studies are tiny. Opening size matters less than what is in it and whether people can see there is more below.

### Cited Findings

| Topic | What the evidence says | Strength |
|---|---|---|
| Rotating carousels | One user failed to find an offer that was the biggest thing on the page, because the panel changed every 5 seconds ([NN/g, 2013](https://www.nngroup.com/articles/auto-forwarding/)). Baymard, updated 2025: 46% of store sites with a home carousel have usability problems; no rotation on phones; stop for good once the user touches it; static sections are the simpler choice ([Baymard](https://baymard.com/blog/homepage-carousel)). | Mixed. The NN/g case is **one person**. Baymard's testing is broader but covers stores. |
| Autoplay motion | Anything that starts by itself, lasts over 5 seconds and sits beside other content must have a way to pause, stop or hide it: WCAG 2.2.2, level A ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). web.dev says avoiding autoplay is usually best ([web.dev video](https://web.dev/learn/performance/video-performance)). | Standard, strong. |
| Taking over the scroll | Disoriented most participants, worse on phones ([NN/g, 2023](https://www.nngroup.com/articles/scrolljacking-101/)). | Real study, sample not stated. |
| First screen | 57% of viewing time above the fold, down from 80% in 2010 ([NN/g, 2018](https://www.nngroup.com/articles/scrolling-and-attention/)). | Good: 120 people, but eight years old. |
| Headline clarity | First 10 seconds decide whether people stay ([NN/g, 2011](https://www.nngroup.com/articles/how-long-do-users-stay-on-web-pages/)). | Strong for time pressure. It does not test wording. |

> **16. If something moves, give it a visible pause button and obey "reduce motion"**
> - **Where seen:** VA ("Pause motion", icon plus words, 145 x 44px, top left), AirPods (36 x 36px, top right), Google Workspace (pause button with a ring showing progress), Notion (round button at the bottom right of the demo). Observed on all four.
> - **How it looks:** 36 to 44px round or pill button in a corner of the moving area.
> - **How it works:** Motion plays by itself; the button stops it. With "reduce motion" on, the AirPods opening starts paused and offers Play instead. The other three were not tested with that setting.
> - **Why it helps:** Meets WCAG 2.2.2 (level A), which both WCAG 2.1 AA and Section 508 include.
> - **When it fails:** Icon-only buttons with no name for screen readers. VA's visible words are the best version.
> - **For VITAL:** Any moving demo on the landing page or in Help should start only when pressed, which is simpler and better than autoplay plus pause. No rotating panels anywhere; lay the three steps side by side as now. VITAL already turns off CSS animation under "reduce motion", but video and script-driven motion need their own check. **Both**; autoplay carousels **not a fit**. Effort: small.

### Inferences
- That four large companies now show pause buttons in the opening area suggests this has become normal practice. Copy the control before copying the motion.

### Gaps
- No published A/B result with method and numbers was found for headline clarity on a small non-commercial site. The often-repeated "2% against 40% clicks" carousel test traces to a vendor blog and was not verified, so it is not used here.

---

## The four looks seen here that could feed direction B

1. **Ruled index (VA.gov).** Warm white, thin lines, large quiet titles, no cards. Closest to today's palette, so the lowest risk. Near no past rejection.
2. **Product as the poster (Linear).** Near-black page, rgb(8, 9, 10), small calm headline, the app window as the picture. Good match with a full-screen 3D scene. Watch-outs: gray on black must still pass contrast, and black with a gold accent would come near the rejected black-and-gold military look, so change the accent.
3. **Plain public service (GOV.UK, Notify, NHS).** One flat color block, very large bold type, square corners, no motion, tiny downloads. Most accessible and fastest. Watch-out: used with a seal, crown or flag blue it could look official, which VITAL must avoid.
4. **Big type, centered (Notion).** 80px headline, black pill button, product window on a painted background. Friendly, but it is the common startup look and says little about medicine.

---

## The five changes I would make first

1. **Show the real thing.** Put a true, simplified screen of a practice run in the landing page's opening area, and one real crop beside each "How it works" step (findings 8, 9). Medium.
2. **Explain the wait.** Three short lines on Landing and Register, and a three-step "you are here" on Waiting for approval, with the date sent and how they will be told (finding 11). Small. Needs Sam's real approval time.
3. **Sort out the two doors.** "Log in" in the top right corner, "Request access" as the filled button, sign-in repeated as a text link (finding 2). Small.
4. **Show the four main links on phones.** Home, Tasks, My training and Practice lanes always visible, the rest under a button that says "Menu" (finding 7). Medium.
5. **Fix the opening's details.** Say what VITAL is in the headline, stop lazy-loading the opening picture, and add a slim footer (findings 1, 4, 15). Small.

**Leave alone:** the height of the opening area, the prototype strip, the "who it is for" line, the three-step story, no carousel, no sticky landing bar, no big drop-down menu, no scroll-driven show.

---

## What I could not verify

- **Four sites refused the visit** (Oscar Health, One Medical, Tesla, Mayo Clinic). Nothing is claimed about their design. That leaves no private US health company in this set.
- **VA's desktop menu by keyboard:** the test picked up a button that could not take focus, probably the hidden phone copy. No conclusion. The phone menu opened by tap.
- **Stripe's and Linear's phone menus** did not open in the tool (it timed out), so only their closed state is described.
- **Why GOV.UK and NHS pages shifted while loading:** cookie banners are the likely cause, not proven.
- **Black shapes on the AirPods page** may come from the automated browser, not the site.
- **Stanford credibility figures for health sites,** and the original 2002 paper: read only through secondary sources.
- **Sample sizes** are not stated for NN/g's scroll-takeover, scroll-animation and photo studies.
- **WCAG 2.4.11** (focus not hidden by sticky bars) is cited from memory; confirm with area 6.
- **VITAL's approval time, whether an approval email is sent, and a public contact route:** not found in the files read. All three are Sam's to supply.
- **Whether real 68W learners react like the people in these studies:** no evidence either way. Five short sessions with medics on the landing page would tell more than any source here.
