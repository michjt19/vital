# Area 3: home screens, catalogs, search and filters, lists, tables, status and progress

Written 2026-12-25. Pages were loaded the same day with the capture tool: 1440 x 900 laptop, 390 x 844 phone, signed out, one visit each. Load times come from one run on one machine and are only a rough guide.

**How to read the labels**

- **Observed**: I loaded the page and saw or measured it.
- **Documented**: the company or its design system says so.
- **Tested**: research with users or a published standard. Where I read only a search summary and not the source page, it says "summary only".
- **Opinion**: advice with no data behind it.
- **Read in source**: I read VITAL's own code (`engine/src/main.js`, `engine/template.html`). I did not run the app.
- **My estimate**: arithmetic or judgment of mine, not a measurement.

**What VITAL has today (corrected brief plus source).** Five finished tasks, growing toward 32. A search box in the top bar of every signed-in page filters the task grid as you type. It is not kept in the web address. There is no filter, sort or grouping. Cards are about 270 x 320 px. My training already stacks its table on phones, already links each task, and already has a Print transcript button, so none of those are recommended below as new.

---

## 1. Which catalog tools pay off, at 5 tasks and at 32?

### Takeaway

At 5 tasks, no new catalog control is worth building; clear status and a sensible order do the work. The one published number I found says to skip filters for short lists of about 10 to 20 items ([VA.gov design system](https://design.va.gov/components/search-filter), Documented). At 32, one row of status filters with counts is enough. A full filter panel is never justified at VITAL's planned size.

| Tool | At 5 tasks | Worth building at | At 32 tasks | Basis |
|---|---|---|---|---|
| Status word on every card | Yes, already there | Now | Essential | Documented (GitHub, GOV.UK) |
| Order by what needs attention | Yes: a fixed order, no control | Now | Yes | Netflix, Documented; threshold my estimate |
| Search box | Already there; low value | Already built | High value | GNOME: search once items exceed what is easily shown (Documented) |
| Search kept in the web address | Little value | About 12, or with filters | Yes | Baymard back-button testing (Tested); threshold my estimate |
| Group headings by status | No, most groups would hold one card | About 12 | Yes | My estimate |
| Filter chips with counts | No | About 15 to 20 | Yes, one row | VA.gov: skip at about 10 to 20 (Documented) |
| Compact cards on phones | Helpful (2 screens of scrolling) | About 8 | Essential (about 13 screens) | My estimate, from measured card sizes |
| Sort menu | No | Probably never | Optional; grouping covers it | My estimate |
| Grid / list switch | No | Probably never | Not needed if phones get compact cards | My estimate |
| Recently used row | No, the Continue card covers it | About 20 | Optional, 3 items at most | My estimate |
| Side filter panel or phone filter sheet | No | Not at 32 | No | VA.gov: for several facets and more than one page of results |
| Pages or "load more" | No | Not at 32 | No | My estimate |

**The scrolling arithmetic (my estimate).** 32 cards at about 336 px each including the gap is about 10,750 px in one column, or 12.7 phone screens. Compact cards of about 100 px would be 3.8 screens. On a laptop with four cards across, the grid is about 2,700 px, or 3 screens. A 65 px row list is 2,080 px, or 2.3 screens. **The gain from rows is large on phones and small on laptops.**

---

## 2. Home: what should I do next, and where do I stand?

### Takeaway

Put one next action first, state standing once in plain numbers, and keep everything else lower. VITAL's Home already picks the right next task but reports the same readiness figure three times.

### Finding 1

> **One "pick up here" action at the top**
> - **Where seen:** Netflix home (Documented, [2015 engineering post, archived copy](https://gwern.net/doc/www/netflixtechblog.com/2f5717e8bbdc98d2caf5c7a972359fbb7e7c0b28.html)): the older rule-based page put Continue Watching first when there was something to resume. MyChart patient portal (Documented, [hospital notice, 2021](https://www.kansashealthsystem.com/news-room/news/2021/02/new-look-for-mychart)): an actionable list of personal to-dos plus shortcuts. Netflix's signed-out page (Observed, [Only on Netflix](https://www.netflix.com/browse/genre/839338)) opens with a "Your Next Watch" row directly under the banner.
> - **How it looks:** Netflix public page: row title 32 px bold, poster cards about 184 px wide, six visible at once, last one fading to show there is more.
> - **How it works:** the page picks the item; the person can accept it or scroll past. Netflix now lets the row's position vary by predicted intent (Documented, [conference slides](https://www.slideshare.net/MohammadHosseinTagha/balancing-discovery-and-continuation-in-recommendations), summary only).
> - **Why it helps:** Netflix reports that members scan down more than across and that the upper left gets the most attention (Documented, 2015). This is the company's own claim; no figures are given in the post.
> - **When it fails:** when the pick is wrong or unexplained. Netflix chooses among thousands of titles; VITAL chooses among 5, so ranking software does not transfer. A simple stated rule does.
> - **For VITAL:** Home. Keep the Continue training card first. The code already picks overdue, then in progress, then due, then not started (Read in source). Add one line saying why, for example "Picked because you started it and have no GO yet." **Both. Small.**

### Finding 2

> **Plain counts instead of a ring when the total is small**
> - **Where seen:** GitHub issues ([microsoft/vscode](https://github.com/microsoft/vscode/issues), Observed): "Open 17,215 / Active 1,492 / Closed 244,502" as words with numbers in small gray pills. No gauge.
> - **How it looks:** 14 px labels; 12 px semi-bold counts on a light gray pill.
> - **How it works:** each count is also the control that shows those items. In the no-results view all three correctly read 0.
> - **Why it helps:** the evidence is **mixed**, so be careful with it.
>   - Against rings: NN/g advises against radial gauges, because angle and area are hard to judge and gauges take space; it suggests linear bars ([2017](https://www.nngroup.com/articles/dashboards-preattentive/), expert advice citing 1980s perception research).
>   - For rings: a lab study with 18 participants found donut charts as quick to read as bars or quicker (under 220 ms versus under 300 ms), while radial bar charts were far slower, under 1,780 ms ([Blascheck et al., 2018](https://www.microsoft.com/en-us/research/uploads/prod/2018/08/GlanceableVis-InfoVis2018.pdf), Tested). The task was comparing two values on a smartwatch, not reading one progress ring.
>   - Decoration costs accuracy: a 2026 study of 202 people found highly stylized goal displays added about 4.5 points of error ([JMIR mHealth](https://mhealth.jmir.org/2026/1/e81972), Tested, summary only; the article page would not load).
> - **When it fails:** a ring is fine as decoration beside the number. It fails as the message. With 5 tasks it can only show 0, 20, 40, 60, 80 or 100 percent.
> - **For VITAL:** Home. Lead with "0 of 5 tasks GO and current" in large type. Drop the ring, or replace it with five short segments, one per task, each labeled by status. At 32, a single straight bar split by status reads better than 32 segments. For a new soldier, "0% ready" is a discouraging first message and adds nothing. **Both. Small.**

### Finding 3

> **Say each number once, and keep the first screen short**
> - **Where seen:** MyChart limits its described home to shortcuts and a to-do list (Documented, link above). NN/g: a dashboard should fit one screen and focus on critical information ([2017](https://www.nngroup.com/articles/dashboards-preattentive/), Opinion from experts).
> - **How it looks:** MS Learn's catalog card, a good model for density (Observed, [Browse all training](https://learn.microsoft.com/en-us/training/browse/)): type, title, minutes, one line of tags, one action. Five facts in 333 x 218 px.
> - **How it works:** summary first; detail one click away.
> - **Why it helps:** fewer competing items. I found **no controlled study** giving a right number of dashboard tiles.
> - **When it fails:** people who monitor live systems do need density. A medic checking in for two minutes does not.
> - **For VITAL:** Home. The ring percentage, the "ICTs GO" tile and the sentence beside the ring are all the same figure (complete divided by available). "Sustainment" also repeats that sentence's due count (Read in source). Show standing once, due dates once, and move Eval GO rate and Hands-on time to My training. **Both. Small.**
> - **Also flag:** the source always draws a "Training habits" card with a day streak and flame emoji, a second ring, and badges. The brief's description of Home does not mention it, so check whether it is on screen. A day streak comes close to rule 5 (no streak pressure), and the flame is near the rejected playful style. Suggest keeping "2 of 3 sessions this week" and removing the streak. **Both. Small.**

### Gaps

- I could not open signed-in Netflix, MyChart, banking or fitness home screens. Banking and fitness homes were not covered by published material I read either.
- Epic's own account of why MyChart changed was blocked (healthcareitnews.com refused the automated request). No usability study of MyChart's home was found.

---

## 3. Catalog: search and filters

### Takeaway

Big catalogs share the same parts: result count, visible chips for active filters, clear all, and state in the address. VITAL needs only the light version, and only once the list passes roughly 15 to 20.

### Finding 4

> **Search that shows its count, keeps its words and survives a refresh**
> - **Where seen:** MS Learn on a phone ([address with a search and a filter](https://learn.microsoft.com/en-us/training/browse/?levels=beginner&terms=azure), Observed); GitHub issues; Coursera ([search for "first aid"](https://www.coursera.org/search?query=first%20aid), Observed).
> - **How it looks:** MS Learn phone: 41 px search field, then "253 results for "azure"" at 18 px semi-bold, with a removable "Beginner" chip (101 x 33 px) between them. Coursera: 48 px field with a clear X inside.
> - **How it works:** opening that address directly restores both the search and the filter. GitHub stores its whole query in the address the same way.
> - **Why it helps:** Baymard found people treat each filter or sort change as a new view and expect Back to step through them; 27% of e-commerce sites did not support that ([2020](https://baymard.com/blog/back-button-expectations), Tested; sample size not stated).
> - **When it fails:** writing a new history entry for every keystroke makes Back useless. Use one entry per finished search, or replace the current entry while typing.
> - **For VITAL:** Tasks.
>   - *Check first:* when someone types in the search box from any page except Tasks, the first keystroke changes the page, and the page change moves focus to the heading. From the code, the second letter would not reach the search box (Read in source, `main.js` lines 335 to 357; **not run, needs a test**). If confirmed, it is the most valuable fix here at any catalog size. **Small.**
>   - *At about 12 tasks or more:* keep the search in the address, for example `#catalog?q=chest`. The router currently splits the address on the first hyphen, so this needs care. **Both. Small to medium.**

### Finding 5

> **A single row of filter chips, not a filter panel**
> - **Where seen:** Airbnb results ([Denver homes](https://www.airbnb.com/s/Denver--CO/homes)), Coursera, IKEA desks ([category page](https://www.ikea.com/us/en/cat/desks-computer-desks-20649/)); all Observed.
> - **How it looks:** Airbnb chips are 34 px tall, 12 px text, 24 px corners, with one "Filters" button first. Coursera: 36 px tall, 14 px semi-bold. IKEA puts the most used filter on the page as 48 px buttons with counts: "20 - 39" (123)", "80+" (2)".
> - **How it works:** one tap narrows the list. IKEA's counts tell you the outcome before you tap. On phones, chips scroll sideways and the last one is visibly cut off or faded.
> - **Why it helps:** counts help people avoid choices that return nothing ([NN/g, 2016](https://www.nngroup.com/articles/applying-filters/), Opinion from experts). Baymard's testing found people lose track of active filters when they are not shown; 28% of sites do not show them ([updated May 2026](https://baymard.com/blog/how-to-design-applied-filters), Tested; sample size not stated).
> - **When it fails:** small lists. VA.gov says skip filters at about 10 to 20 items. Those shops hold 249 to 40,000 items; VITAL will hold 32.
> - **For VITAL:** Tasks, once the list passes about 15 to 20. One row: "All 32 · Needs work 9 · Due soon 3 · GO 20 · Not started ...", single choice, at least 44 px tall for touch even though these companies use 34 to 36. Do not build it now. Filtering by body system or phase would need an approved source for the grouping; status needs none. **Both. Small.**

### Finding 6

> **Update at once when it is instant; use an Apply button only when it is not**
> - **Where seen:** Vercel templates ([catalog](https://vercel.com/templates), Observed): instant. Coursera on a phone (Observed): full-screen sheet with "View" and "Clear all" fixed at the bottom.
> - **How it looks:** Vercel's panel is about 385 px wide with 40 px rows. Ticking a box adds a count of 1 beside the group name and turns "Clear filters" from gray to black. Coursera's phone sheet has two equal buttons about 175 px wide.
> - **How it works:** on Vercel the cards behind the panel changed within the 0.9 seconds before my screenshot. On Coursera the sheet stays until you choose View or close it.
> - **Why it helps:** NN/g suggests instant updates for exploring and a batch Apply for slow pages and phones (2016, Opinion from experts). VA.gov requires a distinct Apply button (Documented).
> - **When it fails:** instant updates that reload the page or move focus. These two sources disagree with Vercel's practice, but their reason is mainly network delay.
> - **For VITAL:** Tasks. The list is already on the device, so update at once with no Apply button and no phone sheet. Announce the new count to screen readers through a live region; the result line on Tasks is not one today (Read in source). Keep focus on the control. **Both. Small.**

### Finding 7

> **A no-results message that keeps the words and offers a way out**
> - **Where seen:** GitHub ([empty search](https://github.com/microsoft/vscode/issues?q=is%3Aissue+state%3Aopen+zzqxqv)) and MS Learn ([empty search](https://learn.microsoft.com/en-us/training/browse/?terms=zzqxqv)), both Observed.
> - **How it looks:** GitHub: 16 px semi-bold "No results matched your search" inside the same table frame, with a short suggestion and a help link. MS Learn: 32 px "No results", an apology and a large decorative picture.
> - **How it works:** GitHub keeps the query in the box with a clear X, and the filters stay usable. MS Learn replaces its filters with "No filters available" and offers no next step.
> - **Why it helps:** the person can fix the search without starting over. GNOME's guideline asks only for clear feedback in the content area ([search guideline](https://developer.gnome.org/hig/patterns/nav/search.html), Documented). No test data found.
> - **When it fails:** a picture and an apology, as on MS Learn.
> - **For VITAL:** Tasks says only "No ICTs match." (Read in source). Change to: No tasks match "chst". Then a "Clear search" button and a line that more tasks are being added. While the catalog is incomplete, also say when a searched task is on the 32-task list but not built yet; that answers the likely real question. **Both. Small.**

### Gaps

- No published study gives a tested item count at which search or filters start to pay off. The VA.gov figure is guidance, and that component is marked "use with caution".
- I did not confirm whether Vercel writes its filters into the address.
- MS Learn's phone filter panel did not open in my capture.

---

## 4. Cards versus rows, and pictures

### Takeaway

Cards suit browsing by picture; rows suit finding, comparing and tracking. VITAL's tasks are similar items people look up by name, which favors rows, but the 3D task pictures are useful at small numbers.

### Finding 8

> **Full cards on a wide screen, compact cards on a phone**
> - **Where seen:** Coursera search on laptop and phone (Observed); GitHub issues as rows (Observed); Vercel as large picture cards (Observed).
> - **How it looks:**
>
> | Site | Laptop | Phone |
> |---|---|---|
> | Coursera | Card about 335 x 417 px, picture 317 x 178 | Card 366 x 194 px, picture shrinks to 64 x 64 at the left |
> | GitHub | Row 65 px, title 16 px, details 12 px gray | Same row, title wraps; details drop below |
> | Vercel | Card 448 x 361 px, 3 across | One column, 329 px per card |
> | MS Learn | Card 333 x 218 px, 3 across | 190 px per card |
> | Airbnb | Card 303 px wide, 394 px pitch | Not captured |
> | Amazon | Card 274 x 635 px, 4 across | Not captured |
>
> - **How it works:** the same content rearranges with CSS. GitHub also offers a normal or compact switch at the top right of the list.
> - **Why it helps:** NN/g says cards are harder to scan than lists, show fewer items at once and suit mixed content rather than similar items ([2016](https://www.nngroup.com/articles/cards-component/); expert advice that cites its own eye tracking, sample not stated). Baymard advises lists when details drive the choice and grids when looks do ([summary only](https://baymard.com/research-articles/collections/product-list), Tested).
> - **When it fails:** rows lose the picture, which matters if soldiers recognize a task by its image. Not tested for VITAL.
> - **For VITAL:** Tasks. Keep the picture cards on laptops, at 5 and at 32. On phones, switch to a compact card: 64 px picture at the left, title, task number, status. At 5 tasks this saves a little over one screen of scrolling; at 32 about nine. **Both. Small.** A full ledger of rows, like GitHub, is a candidate look for **direction B**; keep it plain so it does not drift toward the rejected field-manual style.

### Finding 9

> **Status in one fixed place, in words, with the finished state quiet**
> - **Where seen:** GOV.UK task list ([component](https://design-system.service.gov.uk/components/task-list/), Documented); Carbon status indicators ([IBM](https://carbondesignsystem.com/patterns/status-indicator-pattern/), Documented); GitHub issue rows (Observed).
> - **How it looks:** GitHub: a 16 px outlined icon always at the far left of the row. GOV.UK: "Completed" is plain black text; unfinished items get a colored tag.
> - **How it works:** the eye runs down one column and stops only on what needs action. In GOV.UK's list the whole row is a link, because people tried to click the status.
> - **Why it helps:** GOV.UK bases this on cross-government research, but says the wording and the full-row click still need testing. Carbon says never rely on color alone, combine at least two of color, shape and symbol, and stop at five or six statuses.
> - **When it fails:** badges on every card, which is the "identical cards and badges" look already rejected.
> - **For VITAL:** Tasks, task page and My training. Today the status is a colored word with no symbol (Read in source). The words already satisfy the color rule; add a small distinct shape before each for faster scanning. Make "GO · current" the quietest and "Overdue" the strongest. There are five statuses in use, which is Carbon's limit, so do not add more. **Both. Small.** Making the whole card clickable, with "Open" as the visible cue, is also worth doing. **Small.**

### Finding 10

> **Order and group by what needs attention**
> - **Where seen:** GitHub's sidebar views "Assigned to me", "Mentioned", "Recent activity" (Observed); Netflix rows with plain names so people can skip a whole row (Documented, 2015 post).
> - **How it looks:** GitHub views are 32 px rows in a 255 px sidebar, 14 px text, active one marked with a 4 px blue bar and gray fill.
> - **How it works:** a named group lets you decide on the group before reading its items.
> - **Why it helps:** fewer items to read. Reasoned, not tested, in both sources.
> - **When it fails:** groups of one. Five tasks across five statuses would be all headings. Reordering also costs people who learned positions, so keep the order stable inside each group (task number).
> - **For VITAL:** Tasks. **Now:** same order the Home card uses, no visible control. **At about 12:** headings "Needs attention", "In progress", "Not started", "GO and current". The existing "Additional skills" section stays separate. **Both. Small.**

### Gaps

- No test compares cards and rows for a set of 32 training tasks. A quick trial with three or four medics finding a named task would settle it.

---

## 5. Records: tables, dates and history

### Takeaway

The My training table is already sound on phones. What is missing is order: seven equal columns do not say which row matters.

### Finding 11

> **A table that leads with what is due, sorts by heading and stacks on phones**
> - **Where seen:** US Web Design System table ([USWDS](https://designsystem.digital.gov/components/table/), Documented); NN/g mobile tables ([2017](https://www.nngroup.com/articles/mobile-tables/), Opinion from experts).
> - **How it looks:** numbers right-aligned in even-width digits; on narrow screens each row becomes a labeled block.
> - **How it works:** a sortable heading holds a button and marks its direction for screen readers; a polite live region announces the new order. Tables that scroll sideways can be reached by keyboard.
> - **Why it helps:** keeps labels attached to values. USWDS states it passed WCAG 2.1 AA.
> - **When it fails:** stacking makes comparing across rows harder, and at 32 tasks a stacked seven-field table is long: about 32 blocks of seven lines. NN/g prefers a frozen first column with sideways scrolling when comparison matters.
> - **For VITAL:** My training. Default order: overdue, then nearest "Sustain by" date. Move "Sustain by" next to Status. On phones show only task, status and sustain-by, with the rest under a "Details" disclosure. Sortable headings are not needed at 5 rows; add them at about 12. **Both. Small now, medium with sorting.**

### Finding 12

> **Dates that say both when and how soon; history grouped by month**
> - **Where seen:** GitHub Status history ([page](https://www.githubstatus.com/history), Observed); GitHub issues use "opened 2w ago" (Observed).
> - **How it looks:** month heading 28 px, then a thin vertical line with a 32 px round icon per event, 20 px title, 14 px detail, and a gray exact time range.
> - **How it works:** a plain ordered list with previous and next period buttons.
> - **Why it helps:** relative time answers "how recent", exact time serves as the record. No test data found; both are common practice.
> - **When it fails:** a relative date alone is wrong for a record or a printout.
> - **For VITAL:** My training and Home. Write "12 Mar 2027 · in 77 days" for due dates and use the exact date alone in the printed transcript. Keep Home's activity list to the last three, with "All records" below. **Both. Small.** GitHub Status shifted heavily while loading (layout shift 0.46, against a "good" limit of 0.1); its cartoon banner is **not a fit**.

### Gaps

- Print and export: I found nothing beyond the feature existing, so no evidence-based advice on layout.
- The "good" layout shift limit of 0.1 is Google's published threshold, quoted from memory; area 6 should confirm it.

---

## 6. App shell: navigation, keyboard and the Back button

### Takeaway

VITAL's labeled sidebar is right for laptops. On phones the menu is hidden, and hidden menus are the one shell choice here with solid evidence against them.

### Finding 13

> **Keep the main places visible, on phones too**
> - **Where seen:** GitHub (labeled 255 px sidebar with a "Collapse sidebar" control); Linear's product picture ([home page](https://linear.app/homepage)) with a narrow icon rail plus a labeled list; both Observed.
> - **How it looks:** GitHub rows 32 px high, icon plus word. On a phone GitHub keeps two tabs visible and puts the rest under "More".
> - **How it works:** current place is marked by shape and fill, not color alone.
> - **Why it helps:** in NN/g's study of 179 people on six sites, hidden navigation was used less, found later, and made tasks slower and harder; its video puts discoverability at almost half ([methods](https://www.nngroup.com/articles/hidden-navigation-methodology/), [article](https://www.nngroup.com/articles/hamburger-menus/), Tested, run in December 2015; summary only). A [secondary article](https://www.smartinsights.com/digital-marketing-strategy/are-hamburger-menus-hidden-navigation-good-for-ux/) reports a smaller 20% drop. The study is 11 years old and people know the menu icon better now.
> - **When it fails:** more than about five items do not fit across a phone.
> - **For VITAL:** all signed-in pages. Below 960 px the sidebar becomes a slide-out menu (Read in source). Add a bottom bar on phones with four labeled items: Home, Tasks, Practice lanes, My training. Leave Help, Settings and About in the menu. Hide it in the simulation. The study supports keeping these places visible; putting them at the *bottom* is common practice I did not verify. **Both. Medium.**

### Finding 14

> **Back returns to the same place; breadcrumbs stay minimal**
> - **Where seen:** Baymard ([2020](https://baymard.com/blog/back-button-expectations), Tested); NN/g breadcrumbs ([reviewed September 2026](https://www.nngroup.com/articles/breadcrumbs/), Opinion from experts); GitHub "microsoft / vscode" (Observed).
> - **How it looks:** two short links above the page title.
> - **How it works:** Back should close overlays (37% of sites failed this), undo a filter, and return to the same spot in a long list.
> - **Why it helps:** people expect Back to undo the last visible change. 59% of e-commerce sites got at least one of four such expectations wrong.
> - **When it fails:** NN/g says sites one or two levels deep generally do not need breadcrumbs.
> - **For VITAL:** Tasks to task page and back. Every page change, including Back, scrolls to the top (Read in source). At 5 tasks nobody will notice; at 32 a medic who opens the 25th card loses their place. Remember the scroll position for the task list and restore it on Back. Do this by about 12 tasks. On phones, where the breadcrumb is hidden, show one "‹ Tasks" link on the task page. **Both. Small.**

### Finding 15

> **Keyboard shortcuts: a search key at most, no command menu**
> - **Where seen:** GitHub shows a "/" key hint inside its search box; Amazon ([search results](https://www.amazon.com/s?k=desk+lamp)) lists shortcuts such as "alt + /" for search in its skip menu; both Observed. Linear calls its command menu a core part of the product ([changelog, 2019](https://linear.app/changelog/2019-12-18-new-command-menu), Documented, summary only).
> - **How it looks:** a small outlined key at the right end of a 200 x 36 px search field.
> - **How it works:** pressing the key moves focus to search.
> - **Why it helps:** speed for people who use a tool all day.
> - **When it fails:** single-letter keys misfire for people using speech input. WCAG 2.1.4, Level A, requires a way to turn them off, change them, or limit them to a focused control ([W3C](https://www.w3.org/WAI/WCAG21/Understanding/character-key-shortcuts.html), Tested standard).
> - **For VITAL:** a command menu is **not a fit**: seven destinations and short, occasional visits. "/" to search is optional at 32 tasks, must be off inside the simulation and in text fields, and needs a switch in Settings. **Both. Small. Low priority.**

---

## 7. Loading, saved and error states

### Takeaway

Pages around the simulation should load fast enough to need no indicator. The evidence for gray "skeleton" placeholders is weak and contradictory.

### Finding 16

> **Match the loading signal to the wait, and reserve the space**
> - **Where seen:** NN/g ([2023, reviewed September 2026](https://www.nngroup.com/articles/skeleton-screens/), Opinion from experts). Measured pages, all Observed.
> - **How it looks:** nothing under 1 second; about 2 to 10 seconds, a skeleton for a whole page or a spinner for one part; over 10 seconds, a progress bar with an estimate.
> - **How it works:** Coursera's phone results jumped badly while loading (layout shift 0.83) and Microsoft Learn's empty page moved too (0.20). Vercel's cards did not move at all (0) and showed its main content in 1.2 seconds. Airbnb took 4.4 seconds, then covered the results with a notice that had to be dismissed.
> - **Why it helps:** studies conflict. Viget tested 136 people and the skeleton did worst ([2017](https://viget.com/articles/a-bone-to-pick-with-skeleton-screens), Tested, summary only). Mejtoft and others found it seemed faster than a spinner (2018, cited by NN/g, Tested, summary only).
> - **When it fails:** placeholders that flash on a fast page.
> - **For VITAL:** Home, Tasks, My training: no skeletons. Set width and height on every task picture so cards never jump. Before the 3D scene, if loading usually exceeds 10 seconds on barracks Wi-Fi, show a real progress bar with what is loading. **Both. Small, or medium for the 3D progress bar.**

### Gaps

- I did not research undo messages or saved-state wording, so there is no finding on them. VITAL already has a polite announcement area and a sync status line (Read in source).

---

## What disagrees

- **Rings:** NN/g's advice says avoid; the 2018 lab study found donuts quick to read. Both can hold: the lab task was comparison, and VITAL's problem is a ring that repeats a number nearby.
- **Apply button:** VA.gov requires one, NN/g prefers one on phones, Vercel uses none. VITAL's list is already on the device, so delay is not a concern.
- **Skeletons:** Viget says worst, Mejtoft says better. Treat as unproven.
- **Hidden menus:** "almost half" (NN/g) versus "20%" (secondary article).

## Not a fit for VITAL

- Amazon's 435 of 686 targets under 24 px, "Limited time deal" labels and sales badges: too dense, and urgency is barred by rule 5.
- Airbnb's notice over the results on arrival.
- Netflix's endless rows (9.7 screens, at least 27 MB downloaded in one visit): too heavy, and built for browsing, not for a set task list.
- IKEA's product comparison boxes: tasks are not alternatives to choose between.

## The five changes I would make first

All are small, and all help at 5 tasks as well as 32 except where noted.

1. **Test the search box from Home and My training.** The code suggests focus leaves after the first letter. Fix it if confirmed.
2. **Home: state standing once.** "0 of 5 tasks GO and current" in place of the ring, the first tile and the repeated sentence. Decide what happens to the streak card.
3. **Tasks: order by need, give each status a shape, and add a way out of "no match".**
4. **Phones: compact task cards** with a 64 px picture. Useful now, essential by 32.
5. **My training: sort by what is due next,** with "Sustain by" beside Status, and dates shown as "12 Mar 2027 · in 77 days".

**Then, as the catalog grows:** at about 12 tasks, group by status, restore the scroll position on Back and keep the search in the address. At about 15 to 20, add one row of status chips with counts. The phone bottom bar (medium effort) can go in at any time.

## What I could not verify

- **Signed-in home screens** of Netflix, MyChart, banks and fitness apps. Netflix and MyChart rest on published descriptions, some of them old.
- **The search focus problem.** Read in the code, not run.
- **Whether the "Training habits" streak card is visible** on Home today.
- **Any tested item count** for when search or filters begin to help. The thresholds in section 1 are one guideline plus my judgment.
- **Studies read only as search summaries:** JMIR 2026, Viget 2017 (site refused with "too many requests"), Mejtoft 2018, NN/g's hidden-navigation study, and Baymard's list-versus-grid guidance.
- **Bottom navigation bars, undo, print layout:** no evidence gathered.
- **Sites on the suggested list that I did not load:** YouTube, Booking.com, Apple's store. Linear's command menu help page returned "not found".

## Screens captured (study only, never reuse)

Folder: `%TEMP%/claude/s/557970186125/scratchpad/shots/lists/` (temporary; may be cleared)

- `gh-issues-top.jpg`, `gh-issues-m-top.jpg`, `gh-empty-top.jpg`: rows, phone rows, no results
- `mslearn-top.jpg`, `mslearn-m-top.jpg`, `mslearn-m-scroll1.jpg`, `mslearn-empty-top.jpg`: catalog, active filter chip, weak empty state
- `vercel-top.jpg`, `vercel-f-click2.jpg`, `vercel-m-top.jpg`, `vercel-m-click1.jpg`: catalog, instant filter panel, phone
- `coursera-top.jpg`, `coursera-m-top.jpg`, `coursera-m-click1.jpg`: cards, compact phone cards, phone filter sheet
- `ikea-top.jpg`, `ikea-scroll1.jpg`: filters with counts
- `airbnb-top.jpg`, `netflix-top.jpg`, `linear-top.jpg`, `linear-scroll1.jpg`, `ghstatus-top.jpg`
- `amazon-top.jpg`: shows an approximate delivery location guessed from the internet connection, so do not share it
