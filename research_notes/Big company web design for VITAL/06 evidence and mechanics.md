# Area 6: evidence and mechanics

What research supports, what tested badly, and how to build the good parts with plain browser features.

**Checked:** 25 December 2026. **Labels:** Observed, Documented, Tested, Opinion (section 5 of the research prompt). Two more are used here because they matter to trust:

- **[excerpt]**: the figure came from a search-result summary; the original page was not opened.
- **[code]**: read or measured in VITAL's own source or build today. Not a live-site test.

Pages were read through a tool that summarizes them, so open the link before quoting a figure in public.

**Two facts about VITAL that shape everything below [code]:**

- It is one page. Screens change by the part of the address after `#` (`#catalog`, `#task-…`), drawn by `route()` in `src/main.js`. Features that work between separate pages do nothing here.
- The top bar sits outside the scrolling area (`#shellMain`), so the header cannot cover a focused item. Sticky bars at the *bottom* of panels can.

---

## 1. Speed

### Takeaway
The thresholds are solid as targets and weak as science. Published "speed makes money" figures are nearly all vendor claims from shopping sites. The useful lesson for VITAL is simpler: answer every tap within 0.1 s, show progress on anything longer than about 1 s, and stop making the sign-in page carry the 3D engine.

### Cited findings

**Targets (Documented)**

| Measure | What it means | Good | Poor |
|---|---|---|---|
| LCP | Largest item on screen has appeared | 2.5 s or less | over 4 s |
| INP | Delay from a tap or key to the next visible change | 200 ms or less | over 500 ms |
| CLS | How much the page jumps while loading | 0.1 or less | over 0.25 |

- Judged at the 75th percentile of real visits. No sign of a 2026 change. — [web.dev thresholds, updated May 2025](https://web.dev/articles/defining-core-web-vitals-thresholds)
- Google says the numbers are a compromise between perception and what sites can reach. Research pointed to about 100 ms as ideal for taps; 200 ms was chosen as achievable. A 1 s LCP was rejected because under 10% of sites met it. The CLS line came from Google's own internal testing. — [same source](https://web.dev/articles/defining-core-web-vitals-thresholds)
- How the web does: 48% of sites pass all three on mobile, 56% on desktop (July 2025 data). About 17% of mobile pages wrongly delay-load their main image. — [Web Almanac 2025](https://almanac.httparchive.org/en/2025/performance) (Tested: measurement at scale)

**What feels instant (Tested, old but still the base)**

- 0.1 s feels immediate. 1 s keeps the train of thought. 10 s is the limit of attention; past that, show percent done and a way to stop. For 2 to 10 s, a light "working" sign is enough. Based on work from 1968 to 1991. — [NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)
- Progress bars: 86% of people in Myers's 1985 study liked having them, even when inaccurate. **[excerpt]** — [Carnegie Mellon](https://hcii.cmu.edu/news/nyt-highlights-myers-role-popularizing-progress-bars)

**Speed and behavior: read with care**

| Claim | Who published it | How strong |
|---|---|---|
| Vodafone Italy: LCP 31% better, 8% more sales | Google, with Vodafone | The only one of 19 on the page described as a controlled A/B test — [web.dev](https://web.dev/case-studies/vitals-business-impact) |
| Redbus, Lazada, NDTV, Tencent and others: large gains | Google | Before/after or method not stated. NDTV changed other things at the same time — [same page](https://web.dev/case-studies/vitals-business-impact) |
| 0.1 s faster: retail conversions about 8% up, travel about 10% up | Deloitte, **paid for by Google**; 37 brands, over 30 million sessions, four weeks **[excerpt]** | Large sample, but an association across commercial sites — [web.dev](https://web.dev/case-studies/milliseconds-make-millions), [Deloitte](https://www.deloitte.com/ie/en/services/consulting/research/milliseconds-make-millions.html) |

None of these measured learning, practice or return visits. **Do not quote them as proof that a faster VITAL trains better.**

**Loading the 3D scene (Documented unless noted)**

- Meshopt-packed models unpack considerably faster than Draco, also cover animation, and need gzip or Brotli on top to be worthwhile. Neither makes the running scene faster. — [glTF Transform docs](https://gltf-transform.dev/modules/extensions/classes/EXTMeshoptCompression)
- JPG, PNG and WebP textures all expand fully in graphics memory. Only KTX2 stays small there, at the cost of some work while loading. **[excerpt, forum and blog sources: Opinion]** — [three.js forum](https://discourse.threejs.org/t/gltf-model-memory-usage/42048)
- To keep taps quick: show the visible change first, put slow work after it, break up long tasks, keep the page small. — [web.dev, updated Sept 2025](https://web.dev/articles/optimize-inp)

### VITAL's own weight today [code]

| File | Raw | gzip | Brotli |
|---|---|---|---|
| `ict_sim_engine.html` (everything, including three.js and fonts) | 3.27 MB | 1.21 MB | 1.00 MB |
| `patient.json` | 2.33 MB | 1.54 MB | 1.45 MB |
| `patient-f.json` | 2.79 MB | 1.85 MB | 1.75 MB |
| `human-f.json` | 0.71 MB | 0.33 MB | 0.24 MB |

At 1.6 Mbps (a slow phone connection, chosen as an example), 1.00 MB takes about 5 seconds before anything works. At 5 Mbps, about 1.6 seconds. Actual barracks speeds are unknown.

### Findings

> **Split the front door from the simulator**
> - **Where seen:** general practice; web.dev advises lean scripts at startup (Documented)
> - **How it works:** landing, sign-in, Home and lists load first. The 3D code loads when a medic opens a task page, so it is usually ready by the time they press Start.
> - **Why it helps:** the sign-in page currently downloads the whole 3D engine [code].
> - **When it fails:** a weak connection at the moment of pressing Start. Needs a clear progress message and a "Try again" button. An old page asking for a file replaced by a new release must reload cleanly.
> - **For VITAL:** Landing, Log in, Home, Tasks. The build uses one bundle (`format: 'iife'`); splitting needs `esm` output with esbuild's splitting option. All files stay on VITAL's own site. **Both. Large.**

> **Say how much of the patient has arrived**
> - **Where seen:** NN/g guidance (Tested); VITAL's lanes already show a percentage [code]
> - **How it works:** one bar, one plain sentence, a still picture of the patient behind it. "Try again" on failure.
> - **Why it helps:** progress beats silence once a wait passes a few seconds.
> - **When it fails:** a bar that sticks at 0% or 99%. The lanes' number seems to track building the scene, not the download before it; confirm this on a slow connection.
> - **For VITAL:** single tasks that fetch a patient say only "Getting the patient ready…" [code]. Use sketch 6. **Both. Small.**

### Inferences
- Moving the pictures out of `patient.json` would let the browser cache and decode them separately. They are about 1.3 MB of the 2.3 MB file [code].
- Give 3D files names that change with their contents and let browsers keep them for a year, so a second visit downloads nothing.

### Gaps
- VITAL's live loading times, compression and cache settings were not measured.
- No study was found linking page speed to training results.

---

## 2. Accessibility

### Takeaway
Federal law still points to WCAG **2.0** AA. Meet 2.1 AA as planned, and add the six new WCAG 2.2 A/AA rules now, because two of them (dragging and small targets) hit a 3D simulator directly.

### Cited findings

**What the law points to**
- The Revised 508 Standards name WCAG 2.0 Level A and AA (2008) for web pages, documents and software. — [U.S. Access Board](https://www.access-board.gov/ict/) (Documented)
- A search found no finished rule moving to 2.1 or 2.2. WCAG 2.2 is now also an ISO standard (ISO/IEC 40500:2025). **[excerpt]** — [Access Board news, 2026](https://www.access-board.gov/news/2026/06/11/celebrating-25-years-of-section-508-standards/)

**What WCAG 2.2 adds at Level A and AA** — [W3C](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/) (standard)

| Rule | Plain meaning | Where it matters in VITAL |
|---|---|---|
| 2.4.11 Focus not obscured (AA) | The selected item is never fully hidden behind a bar | Sticky bottom bars in panels |
| 2.5.7 Dragging (AA) | Anything done by dragging also works with taps | **3D scene:** turning the view, placing or moving kit |
| 2.5.8 Target size (AA) | At least 24 by 24 px, or enough space around it | Body targets, table icons, filter chips |
| 3.2.6 Consistent help (A) | Help stays in the same place | Help link on every screen |
| 3.3.7 Redundant entry (A) | Do not ask twice for the same thing in one process | Register, then first-run profile |
| 3.3.8 Accessible sign-in (AA) | No memory test: allow paste and password managers, no puzzles | Log in, Register, Reset |

Rule 4.1.1 (Parsing) was removed. Focus Appearance (2.4.13) is AAA, but its measure is a good target: a ring at least 2 px thick with 3:1 contrast.

**What big sites get wrong** — [WebAIM Million, February 2026, one million home pages](https://webaim.org/projects/million/) (Tested)

- 95.9% had detectable failures, up from 94.8%. Average 56.1 errors a page, up 10.1%.
- Low contrast 83.9%, missing image text 53.1%, unlabeled inputs 51%, empty links 46.3%, empty buttons 30.6%, no page language 13.5%.
- Pages using ARIA averaged 59.1 errors against 42 without. This is a correlation: complex pages use more ARIA.
- 22% of ARIA menus created barriers. One in ten "skip" links was broken.
- **Lesson:** "a big company does it" is no evidence of quality. All six can be found with a free checker and fixed with plain HTML and better colors.

**Moving between screens in a one-page app** — [Marcy Sutton and Fable, June 2019](https://www.gatsbyjs.com/blog/2019-07-11-user-testing-accessible-client-routing) (Tested: five people using screen readers, magnification, voice control and switches)

- Moving focus to the new screen's heading worked best for screen reader users. Resetting to the top of the app was overwhelming.
- Large focus targets broke for people using magnification. Small sample; no larger study was found.

**Messages** — a status message must reach screen readers without stealing focus. [GitHub Primer](https://primer.style/accessibility/toasts/) lists this rule (4.1.3) among the ones pop-up messages break.

**Dialogs** — `showModal()` moves focus in, makes the page behind inert, and closes on Esc. Always include a visible Close or Cancel button, and never put `tabindex` on the dialog. — [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) (Documented)

**Reduced motion** — W3C's rule on motion started by interaction is AAA. Movement and parallax count; fades and color changes do not. — [W3C](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

### What VITAL already does well [code]
Moves focus to the heading on each screen change; has a skip link; holds Tab inside open dialogs; has its own reduced-motion setting as well as the system one. **Keep these.**

### Two likely problems [code, read but not run]

1. **Search may drop letters.** Typing in the top-bar search from any page other than Tasks changes the address, which runs `route()`, which moves focus to the Tasks heading. The second letter onward would then miss the search box. Sources: `src/main.js` line 357 and the focus line near the end of `route()`. Test by typing "airway" quickly from Home.
2. **Search results are not announced.** The match count goes into `#catSummary`, which is not a live region, so a screen reader user hears nothing as the list shrinks.

> **A tap alternative for every drag**
> - **Where seen:** WCAG 2.2, 2.5.7 (standard)
> - **How it works:** buttons to turn the view; tap the item, then tap the place.
> - **Why it helps:** also helps on phones and laptop trackpads, not only disabled users.
> - **When it fails:** if the drag *is* the skill being graded, the rule allows it. That is a training decision, not a design one.
> - **For VITAL:** list every drag in the simulation and mark which already has a tap path. **Both. Medium.**

### Gaps
- Whether Section 508 legally applies to a prototype was not assessed.
- No screen reader or live contrast test was run on VITAL.

---

## 3. Interaction feedback

### Takeaway
Tested: instant response, visible progress, messages that stay put. Mostly habit: skeleton screens, corner pop-ups, optimistic updates. Undo over "Are you sure?" is strong expert agreement, not lab-proven here.

| Question | What the evidence says | Label | For VITAL |
|---|---|---|---|
| Skeleton, spinner or bar? | **Disputed.** Viget (2017, 136 people): skeletons *felt slower* (2.82 s) than a spinner (2.41 s) or a blank screen (2.29 s). A 2018 academic study leaned toward skeletons but found no significant difference. **[excerpt: Viget's site returned "too many requests"]** — [Viget](https://viget.com/articles/a-bone-to-pick-with-skeleton-screens) | Tested, conflicting | Under 1 s show nothing; 1 to 10 s a line of text; longer a real bar. Skip shimmering skeletons |
| Pop-up message or inline? | GitHub advises against toasts: they vanish too soon, appear away from the action, cover buttons, and fall outside a magnified view — [Primer](https://primer.style/accessibility/toasts/). GOV.UK reports people often miss even full banners — [GOV.UK](https://design-system.service.gov.uk/components/notification-banner/) | Documented; GOV.UK cites its own research | Put the message next to the button that caused it and leave it there |
| Confirm or undo? | Too many confirmations get clicked through. Prefer undo. If you must confirm, name the result on the button ("Delete file") and do not preselect the risky choice — [NN/g, reviewed Aug 2026](https://www.nngroup.com/articles/confirmation-dialog/) | Opinion (expert; no data in the article) | Undo for preferences; confirm for deleting an account |
| Show success before the server agrees? | No controlled study found. Duolingo warns that corrected scores look jarring — [Duolingo](https://blog.duolingo.com/frontend-prediction/) **[excerpt]** | Opinion | Fine for a preference. **Never for GO / NO-GO or a saved record**: say "Saving", then "Saved" |
| Where to report a form error? | Not in a banner. Use a message at the field plus a summary — [GOV.UK](https://design-system.service.gov.uk/components/notification-banner/) | Documented | See area 2 |
| Hover effects | Touch has no hover. Put hover styling inside `@media (hover: hover)` (all current browsers, [MDN data](https://bcd.developer.mozilla.org/bcd/api/v0/current/css.at-rules.media.hover.json)) and never hide information behind it | Documented | Task cards must show status and action without hovering |

**Button states to define once:** normal, hover (mouse only), pressed (change within 0.1 s), focus (2 px ring), working ("Saving…", ignore a second press), done, failed with a reason. A disabled button that gives no reason leaves people stuck; prefer an active button that explains what is missing (Opinion).

> **Messages that stay beside the action**
> - **Where seen:** Primer's recommended replacement for toasts; GOV.UK banners (Documented)
> - **How it works:** an empty status line sits in the page from the start. Text appears when something happens and stays until the next action.
> - **Why it helps:** no reading deadline; found by magnification and screen reader users.
> - **When it fails:** if the action moves the person to another screen, show it at the top of the new one instead.
> - **For VITAL:** `announce()` shows a message at the top center for 4.2 seconds [code]. Use sketch 5 in Settings and My training. The simulator's own messages are a separate decision, since space and timing differ there. **Both. Small.**

---

## 4. Motion

### Takeaway
Motion helps when the movement *is* the lesson, such as how a tourniquet tightens. Interface motion has little test evidence behind its exact timings; keep it short, small and optional.

### Cited findings

- **Learning from animation (Tested, [excerpt]):** versus still pictures, 26 studies found a modest gain (d = 0.37); a later analysis of 140 comparisons found less (g = 0.23). Realistic, relevant movement did best. The gain is largest when the change itself must be learned. — [Höffler & Leutner 2007](https://www.leibniz-ipn.de/en/research/publications/instructional-animation-versus-static-pictures-a-meta-analysis), [2021 review of later work](https://link.springer.com/article/10.1007/s11251-021-09541-w)
- **Timings (Opinion):** about 100 ms for a checkbox, 200 to 300 ms for a dialog, up to 400 ms for large movement, nothing over 500 ms. Exits faster than entrances; ease-out for arrivals. NN/g presents these as rules of thumb to adjust. — [NN/g 2020](https://www.nngroup.com/articles/animation-duration/)
- **Harm (standard):** parallax and scroll-linked movement can cause dizziness, headache and nausea. — [W3C](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

> **Two kinds of motion, two rules**
> - **How it looks:** interface changes 100 to 250 ms, fading more than sliding. Teaching motion runs at the speed the learner needs, with replay and pause.
> - **When it fails:** ambient movement behind text; anything the learner must wait for.
> - **For VITAL:** spend the motion effort on procedure demonstrations in Instruction, not on page effects. With reduced motion on, show the same step as numbered stills. **Both. Medium.**

---

## 5. Patterns that tested badly or do not transfer

| Pattern | Evidence | Verdict for VITAL |
|---|---|---|
| **Carousels** | Notre Dame: about 1% of home page visitors clicked; 84% of those clicks were on the first slide. One site that rotated by itself reached 8.8%, so results vary — [Runyon 2013](https://erikrunyon.com/2013/01/carousel-interaction-stats/) (Tested: site logs). NN/g's well-known auto-rotation article rests on **one user** — [NN/g 2013](https://www.nngroup.com/articles/auto-forwarding/) | **Not a fit.** Show three steps side by side |
| **Hamburger menu on desktop** | 179 people, six sites. Hidden menus were used in 27% of cases, visible ones 48%. Tasks at least 39% slower on desktop, 15% on mobile. Finding things fell by over 20% — [NN/g 2016](https://www.nngroup.com/articles/hamburger-menus/) (Tested) | Keep the visible sidebar on laptops. On phones, show the two or three main links and put the rest in a menu |
| **Infinite scroll** | Shoppers looked at more items but less carefully; harmful for search results and on phones. "Load more" did better — [Baymard via Smashing](https://smashingmagazine.com/2016/03/pagination-infinite-scrolling-load-more-buttons) (Tested, shopping) **[excerpt]** | **Not a fit.** 5 to 32 tasks belong on one page |
| **Scroll-jacking** | Most participants were at least mildly disoriented; some thought the page was broken. A short BBC example was liked. Number of people not stated — [NN/g 2023](https://www.nngroup.com/articles/scrolljacking-101/) (Tested) | **Not a fit**, including the "Apple-style" landing page in direction B |
| **Pop-ups on arrival** | Repeated frustration; one person abandoned the task — [NN/g 2019](https://www.nngroup.com/articles/popups/) (Tested, small and descriptive) | None on arrival. Keep the training-aid notice as page text |
| **Forced tours** | 70 people, four simple phone apps. Those who read the tutorial did no better (91% against 94%, not significant) and rated tasks *harder* — [NN/g 2020](https://www.nngroup.com/articles/mobile-tutorials/) (Tested) | Keep the first-run tour easy to skip and short. Teach a control when it is first needed. A 3D simulator is harder than those apps, so do not remove all orientation |
| **Streaks** | Seven studies: an unbroken streak raises activity, a broken one lowers it, more so when people blame themselves; a way to repair it softens this — [Silverman & Barasch, 2023](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions) (Tested) **[excerpt]** | **Not a fit.** Duty and field time would break streaks. Show dates and what is due. Keep the weekly goal free of "you missed" wording |
| **Dark patterns** | 642 subscription sites and apps checked in 2024: nearly 76% used at least one possible dark pattern, nearly 67% several. The review did not judge legality — [FTC](https://ftc.gov/news-events/news/press-releases/2024/07/ftc-icpen-gpen-announce-results-review-use-dark-patterns-affecting-subscription-services-privacy) (Tested). Controlled experiments: aggressive tricks provoke backlash, and less-educated people are more affected by mild ones — [Luguri & Strahilevitz 2021](https://academic.oup.com/jla/article/13/1/43/6180579) **[excerpt]** | Common does not mean acceptable. Section 3 already bans these |
| **"Everything above the fold"** | Half true. 120 people: 57% of viewing time was on the first screen, 74% on the first two. In 2010 the first screen took 80% — [NN/g 2018](https://www.nngroup.com/articles/scrolling-and-attention/) (Tested, eye tracking) | Put the next task and main button first. Do not cram the rest |
| **"Three-click rule"** | Not supported. 44 people, 620 tasks, over 8,000 clicks: no link between number of clicks and giving up or satisfaction — [Porter 2003](https://articles.centercentre.com/three_click_rule/) (Tested) | Make each step obvious instead of counting clicks |
| **"Dark mode is easier on the eyes"** | Mixed. Dark text on light read better for normal vision, more so at small sizes. Some people with cloudy eyes read better in dark — [NN/g review 2020](https://www.nngroup.com/articles/dark-mode/) (Tested, several studies) | The light default is right. Dark is a reasonable option, not a health claim. A dark-only direction B needs larger type |
| **Autoplay video or sound** | No study opened for these notes. WCAG has long required a way to stop it (from memory, not re-checked) | None. Start sound only after the medic presses Start |

**Why big-company habits may not transfer:** they design for thousands of products, strangers deciding whether to buy, and constant A/B testing. VITAL has a short list, people who already have a reason to be there, and too few visits to run A/B tests. Watching five medics use a page will teach more than copying a large site (Opinion).

---

## 6. Mechanisms without libraries

### Takeaway
Nearly everything asked about now works in Chrome, Safari and Firefox. Two popular ones, transitions between separate pages and speculation rules, do nothing for a one-page app.

### Browser support, checked 25 December 2026

Source: [Web Platform Status](https://webstatus.dev/) (data read from its public feed), cross-checked for the newer features with [MDN compatibility data](https://github.com/mdn/browser-compat-data). Edge supports everything Chrome does here. **Widely** means supported everywhere for about 30 months: use freely. **Newly** means all current browsers, but not older ones: use only as an extra.

| Feature | Chrome | Safari | Firefox | Status | Without it | VITAL use |
|---|---|---|---|---|---|---|
| `<dialog>` | 37 | 15.4 | 98 | **Widely** | Not needed | Replace custom dialogs over time |
| `closedby` on dialog | 134 | 27.3 | 141 | Newly (14 Dec 2026) | Esc and Cancel still work | Optional |
| `popover` | 116 | 17, iPhone 18.3 | 125 | Newly (Jan 2025) | Show the content inline | Filter panel, small help notes |
| `<details name>` | 120 | 17.2 | 130 | Newly (Sept 2024) | All sections can be open at once | Help questions |
| Anchor positioning | 125 (all parts 157) | 26 (27) | 147 (162) | Newly; see note | Fixed position | Skip for now, or as an extra |
| View transitions, same page | 111 | 18 | 144 | Newly (Oct 2025) | Screen changes at once | **Yes, sketch 3** |
| View transitions, between pages | 126 | 18.2 | 162 | Newly (8 Dec 2026) | Normal page load | **No effect: VITAL is one page** |
| Scroll-driven animation | 115 | 26 | 159 | Newly (27 Oct 2026) | Static content | Avoid; at most a reading bar |
| Container queries | 105 | 16 | 110 | **Widely** | Not needed | Cards that adapt to their space |
| `:has()` | 105 | 15.4 | 121 | **Widely** (June 2026) | Not needed | Style a card by its contents |
| Scroll snap | 69 | 11 | 68 | **Widely** | Not needed | Rarely; do not build a carousel |
| `field-sizing` | 123 | 26.2 | 152 | Newly (June 2026) | Fixed-height box | "Report an issue" note |
| Customizable `<select>` | 135 | 27 | **No** (behind a setting) | Limited | Normal menu | Safe as an extra only |
| `content-visibility` | 108 | 26 | 130 | Newly (Sept 2025) | Draws everything | Little gain with 32 cards |
| Speculation rules | 109 | 27.3 | **No** (test version only) | Limited | Normal load | **No effect: VITAL is one page** |
| `inert` | 102 | 15.5 | 112 | **Widely** | Not needed | Page behind an overlay |
| `prefers-reduced-motion` | 74 | 10.1 | 63 | **Widely** | Not needed | Already used |
| IntersectionObserver | 58 | 12.1 | 55 | **Widely** | Not needed | Pause 3D when off screen |
| History API | 5 | 5 | 4 | **Widely** | Not needed | **Yes, sketch 1** |
| Navigation API | 102 | 26.2 | 147 | Newly (Jan 2026) | History API | Not needed |

**Note on anchor positioning.** Sources differ because they count different things. The core arrived in Firefox on 13 January 2026 ([Firefox 147 notes](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/147)). The status site gives later versions because it waits for every sub-feature. [caniuse](https://caniuse.com/css-anchor-positioning) lists Firefox 147 as partial.

**Check your own visitors.** Which browser versions medics use, and whether any are held on older versions, is unknown. "Newly" features must therefore never be needed to finish a task.

### Six sketches

Original code. The JavaScript below was run as printed on a small test page in Chromium 159 on 25 December 2026, with no errors. **Not run in Safari or Firefox, and not run inside VITAL.** `$` means `document.querySelector`.

**1. Task list with its state in the address.** Builds on the existing search box.

```js
const listState = () => new URLSearchParams(location.hash.split('?')[1] || '');
function setList(key, value, newStep) {           // newStep: Back undoes it
  const p = listState();
  if (value) p.set(key, value); else p.delete(key);
  history[newStep ? 'pushState' : 'replaceState'](null, '', '#catalog' + (String(p) && '?' + p));
  drawList();
}
let quiet;
function drawList() {
  const p = listState(), q = (p.get('q') || '').toLowerCase(), show = p.get('show') || '';
  if ($('#topSearch').value.trim().toLowerCase() !== q) $('#topSearch').value = p.get('q') || '';
  $('#show').value = show;
  const hits = TASKS.filter((t) => t.title.toLowerCase().includes(q) && (!show || t.status === show));
  $('#taskList').replaceChildren(...hits.map(card));
  clearTimeout(quiet);                             // announce once typing stops
  quiet = setTimeout(() => { $('#listCount').textContent = `${hits.length} of ${TASKS.length} tasks`; }, 400);
}
$('#topSearch').addEventListener('input', (e) => setList('q', e.target.value.trim()));
$('#show').addEventListener('change', (e) => setList('show', e.target.value, true));
```

- **Page needs:** `<p id="listCount" role="status"></p>`, present from the start. Use ordinary radio buttons or a select for filters.
- **Fitting it to VITAL:** three changes in `route()`. (a) Cut the address at `?` before choosing the screen; today `#catalog?q=…` would fall through to Home. (b) Do not move focus to the heading while the search box is in use. (c) `route()` already redraws on Back, so no other listener is needed.
- **Tested:** typing filtered the list and kept focus; Back removed the filter but kept the search; reload restored both.
- **With 5 tasks,** search alone is enough. Add "Due", "Not started" and "GO" filters at roughly a dozen tasks (Opinion).
- **Fallback:** none needed.

**2. Accessible dialog.**

```html
<dialog id="resetDlg" aria-labelledby="rsT">
  <form method="dialog">
    <h2 id="rsT">Start fresh on this account?</h2>
    <p>This device's saved record will be replaced.</p>
    <button value="keep" autofocus>Keep my records</button>
    <button value="reset">Start fresh</button>
  </form>
</dialog>
```
```js
const dlg = $('#resetDlg');
$('#resetOpen').addEventListener('click', () => { dlg.returnValue = ''; dlg.showModal(); });
dlg.addEventListener('close', () => { if (dlg.returnValue === 'reset') startFresh(); });
```

- **Tested:** focus started on the safe choice, stayed off the page behind, Esc closed it, and focus returned to the opening button.
- **Trap:** a rule such as `.dlg { display: grid }` would keep a closed dialog visible. Write `dialog[open]` instead.
- **For VITAL:** today's dialogs already hold Tab inside, so this is a tidy-up for new work, not urgent. Keep the existing ids.
- **Menus:** for a list of links, use a button with `aria-expanded` and plain links. Avoid `role="menu"`; 22% of those created barriers (WebAIM).

**3. Screen-to-screen transition.**

```js
function showPage(draw) {
  const still = document.documentElement.dataset.motion === 'reduce'
    || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || document.hidden || !document.startViewTransition) return draw();
  document.startViewTransition(draw);
}
```
```css
::view-transition-old(root), ::view-transition-new(root) { animation-duration: 160ms; }
.topbar { view-transition-name: topbar; }  /* stays still while the page fades */
```

- **Trap (tested):** `draw` runs a moment later, not at once. Anything that depends on the new screen, including moving focus to its heading, must go inside `draw`.
- Do not use it entering or leaving the 3D scene; its effect on the canvas was not tested. Two visible items may not share a transition name ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API/Using)).
- **Fallback:** built in; the screen simply changes.

**4. Sticky bar that does not hide focus.**

```css
#shellMain { scroll-padding-block: 1rem calc(var(--bar-h, 0px) + 1rem); }
.actionbar { position: sticky; bottom: 0; }
@media (max-height: 30rem) { .actionbar { position: static; } }  /* short or zoomed screens */
```
```js
new ResizeObserver(([e]) => $('#shellMain').style
  .setProperty('--bar-h', `${e.target.offsetHeight}px`)).observe($('.actionbar'));
```

- **Tested:** moving through nine links, the bar overlapped two without the padding and none with it.
- Put the padding on the box that scrolls. In VITAL that is `#shellMain` or the panel, not `html`. For a sticky *top* bar, use the first value instead.
- Method is W3C's [technique C43](https://www.w3.org/WAI/WCAG22/Techniques/css/C43). **Fallback:** none needed.

**5. Saved message with undo.**

```html
<p id="saved" role="status" tabindex="-1"></p>
<button id="undo" type="button" hidden>Undo</button>
```
```js
function tell(text, undo) {
  $('#saved').textContent = text;
  const b = $('#undo');
  b.hidden = !undo;
  b.onclick = () => { undo(); tell('Change undone.'); $('#saved').focus(); };
}
// tell('Sound is off.', () => setSound('on'));
```

- No timer. The message stays until the next one. Focus moves to the message because the button that had it disappears.
- **Tested:** undo restored the value, the message updated and focus was kept.
- **For VITAL:** preferences and the weekly goal. **Not for training records**, which only ever get added to. Say "Saved" only after the account confirms; otherwise say it will send when the connection returns, as "Report an issue" already does.

**6. 3D loading progress.**

```js
async function loadJson(url, fullSize, onPart) {   // fullSize: bytes before compression, set by the build
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const reader = r.body.getReader(), words = new TextDecoder();
  let got = 0, text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length; text += words.decode(value, { stream: true });
    onPart(Math.min(1, got / fullSize));
  }
  return JSON.parse(text + words.decode());
}
```
```html
<label for="load">Getting the patient ready</label>
<progress id="load" max="1" value="0"></progress>
```

- **Trap (measured):** do not divide by the `Content-Length` header. In the test it said 472,614 bytes while 2,488,897 arrived, because the header counts the *compressed* size. The bar would have hit 100% about a fifth of the way through. Have `build.mjs` write each file's true size.
- Save the last 10 to 20% for building the scene, so the bar does not sit at 100%.
- Announce the start, the finish and any failure. Do not announce every percent.
- Start the download when the task page opens, and show "Try again" if it fails.
- **Fallback:** none needed for current browsers.

---

## The five changes I would make first

1. **Fix and extend task search** (Tasks, top bar). Check the lost-focus problem, announce the match count, and keep the search in the address. *Small to medium. Both.*
2. **Show real loading progress for single tasks,** with a still picture and "Try again". *Small. Both.*
3. **Load the 3D engine only when a task page opens,** so Landing, Log in and Home are light. *Large, and the biggest speed gain. Both.*
4. **Give every drag in the simulator a tap alternative** and check targets are at least 24 px (44 px is better on phones; Opinion). *Medium. Both.*
5. **Replace the 4-second pop-up with a message that stays beside the action,** with undo for preferences. *Small. Both.*

**Leave alone:** the visible sidebar, the light default, focus moving to the heading, the reduced-motion setting, and one page of tasks with no paging.

## What I could not verify

- **VITAL live:** speed, server compression, caching, contrast and screen reader behavior were not tested. The two likely problems in section 2 come from reading the code.
- **Sketches in Safari and Firefox:** only Chromium was available.
- **Viget's skeleton study:** the site returned "too many requests" twice and its Medium copy refused the visit, so the figures come from a search summary.
- **Other [excerpt] items:** Deloitte's method and limits, the learning-animation meta-analyses, the streak studies, Baymard's list testing, Luguri and Strahilevitz, Myers 1985, the KTX2 memory claim, and the Duolingo post. Good leads; check before quoting.
- **Section 508 rulemaking:** no finished update was found, but the Federal Register was not searched, so a *proposed* rule cannot be ruled out.
- **Optimistic updates and autoplay:** no controlled study was found or opened.
- **Barracks connections, laptop age and browser versions:** unknown. A short look at VITAL's own visits would settle how freely to use "Newly" features.
