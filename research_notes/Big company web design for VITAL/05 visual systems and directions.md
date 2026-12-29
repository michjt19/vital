# 05. Visual systems and new directions

Area 5 of the research prompt. All pages loaded and all values read on 2026-12-25 unless a line says otherwise. "Observed" means a screenshot plus measured facts at 1440 x 900. Contrast ratios are calculated with the WCAG formula, not estimated. Color-blindness figures use the Machado 2009 full-severity matrices and an OKLab distance times 100: roughly, under 10 is hard to tell apart at a glance. That cutoff is a working rule of mine, not a standard.

## Key question 1: What do the major systems specify today, and where do they agree?

### Takeaway
They agree on far more than their looks suggest: one type family, a 4-pixel-based spacing scale, two or three text weights, one accent, status shown by more than color, and small quick motion. They split on body text size, and the split is by job: **13 to 14px for work tools, 16 to 19px for sites people read**. VITAL is both, but its stylesheet is set almost entirely at tool sizes.

### Cited findings

#### Table 1. Published type, spacing and corner values

| System | Body text, size/line | Type scale (px) | Spacing | Corner radius (px) |
|---|---|---|---|---|
| Apple HIG | iOS 17pt default, 11pt minimum; macOS 13pt, 10pt minimum | Text styles that scale with the user's setting; advises against light weights | No web grid found | No published web value found; 28 on [apple.com/health](https://www.apple.com/health/) (observed) |
| Google Material 3 | 16/24 large, 14/20 medium, 12/16 small | 11, 12, 14, 16, 22, 24, 28, 32, 36, 45, 57 | Not read | 4, 8, 12, 16, 28, full |
| Microsoft Fluent 2 | 14/20 | 10, 12, 14, 16, 20, 24, 28, 32, 40, 68 | 2, 4, 6, 8, 10, 12, 16, 20, 24, 32 | 2, 4, 6, 8, 12, 16, 24, 32, 40 |
| IBM Carbon | 14/20 product, 16/24 web pages | 12, 14, 16, 20, 28, 32, 42, 54 (up to 92 fluid) | 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160 | Not read; 4 on ibm.com cards (observed) |
| Atlassian | 14/20 default, 16/24 long reading | 12, 14, 16, 20, 24, 28, 32 | Not read | 2, 4, 6, 8, 12, 16, full |
| Shopify Polaris | 13/20 default theme, 16/24 mobile theme | 11, 12, 13, 14, 16, 18, 20, 22, 24, 30, 32, 36, 40 | 1, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64 and up | 2, 4, 6, 8, 12, 16, 20, 30 |
| GitHub Primer | Base steps 12, 14, 16 | 12, 14, 16, 20, 32, 40 | 2, 4, 6, 8, 12, 16, 20, 24, 28, 32 and up | 3, 6, 12, full |
| Salesforce Lightning (first generation) | Base token 16 | Not read | Not read | 2, 4, 8, 16 |
| USWDS | At least 16 | 13, 14, 15, 16, 17, 22, 32, 40, 48 (theme defaults) | Not read | Not read |
| VA.gov | 16 | 12, 14, 15, 16, 17, 22, 32, 40, 48 | Not read | 4 at most (observed) |
| GOV.UK | 19/25, small text 16/20 | 16, 19, 24, 27, 36, 48, 80 | Not read | Not read |
| NHS | 19 large screen, 16 small | 14, 16, 19, 22, 26, 36, 48, 64 | Not read | 4 (observed) |

Sources, all Documented: [Apple typography](https://developer.apple.com/design/human-interface-guidelines/typography), [Material tokens](https://github.com/material-components/material-web/tree/main/tokens/versions/v0_192) (an older token release, and it does not include Expressive additions), [Fluent typography](https://fluent2.microsoft.design/typography) and [Fluent token package](https://unpkg.com/@fluentui/tokens/lib/global/), [Carbon type sets](https://carbondesignsystem.com/elements/typography/type-sets/) and [spacing](https://carbondesignsystem.com/elements/spacing/overview/), [Atlassian typography](https://atlassian.design/foundations/typography/) and [radius](https://atlassian.design/foundations/radius), [Polaris token file](https://unpkg.com/@shopify/polaris-tokens/dist/css/styles.css), [Primer typography](https://primer.style/product/primitives/typography/) and [size](https://primer.style/product/primitives/size/), [Lightning tokens](https://unpkg.com/@salesforce-ux/design-system@2.264.3/design-tokens/dist/radius.common.js), [USWDS font size](https://designsystem.digital.gov/design-tokens/typesetting/font-size/), [VA typography](https://design.va.gov/foundation/typography), [GOV.UK type scale](https://design-system.service.gov.uk/styles/type-scale/), [NHS typography](https://service-manual.nhs.uk/design-system/styles/typography).

#### Table 2. What the live pages measured (Observed, desktop)

| Page | Font | Most-used text | Main heading | Corners | Common hover timing | Downloaded, at least |
|---|---|---|---|---|---|---|
| [linear.app](https://linear.app/) | Inter Variable | 15/24 | 44px w590 | pill, 6, 8 | 0.10 to 0.16s | 1.4 MB |
| [vercel.com](https://vercel.com/) | Geist | 14/20 | 64px w400 | pill, 6 | 0.10 to 0.15s | 0.3 MB |
| [ibm.com/products](https://www.ibm.com/products) | IBM Plex Sans | 16/22 | 67.5px w300 | 4, 15 | 0.07 to 0.15s | 6.7 MB |
| [apple.com/health](https://www.apple.com/health/) | SF Pro | 17/21 to 17/25 | 28px w600 | 28, 18 | 0.32 to 0.34s | 1.6 MB |
| [nhs.uk asthma page](https://www.nhs.uk/conditions/asthma/) | Frutiger | 19/28 | 48px w600 | 4 | 0.1s | 2.6 MB |
| [va.gov/health-care](https://www.va.gov/health-care/) | Public Sans | 16/25.6 | 40px w700 | 0 to 4 | 0.3s | 2.2 MB |
| [headspace.com](https://www.headspace.com/) | Apercu | 20/30 | 64px w700 | 16, 32, 24 | 0.15s | **32.7 MB** |
| [butterflynetwork.com](https://www.butterflynetwork.com/) | Biotif | 16/24 | 56px w700 | 4, 16 | 0.25s | 1.8 MB |
| [garmin.com](https://www.garmin.com/en-US/) | Roboto and Oswald | 14.4/20 | 40px w400 condensed | 0, pill tags | 0.2s | 5.3 MB |
| [msf.org](https://www.msf.org/) | GT America Condensed, Tiempos | 16/23 | 72px condensed | 0, 20 | 0.35s | 1.6 MB |
| [British Red Cross, learn first aid](https://www.redcross.org.uk/first-aid/learn-first-aid) | Helvetica Neue | 18/28 | 46px w700 | 0 to 2 | 0.3s | 1.0 MB |

#### Findings

> **1. Two text sizes for two jobs**
> - **Where seen:** 13 to 14px default in Polaris, Atlassian, Fluent and Carbon product text; 16 to 19px in USWDS, VA, NHS, GOV.UK and Carbon web pages (Documented, Table 1). The British Red Cross first-aid page uses 18/28 (Observed).
> - **How it looks:** tool text sits on a 20px line; reading text on a 24 to 28px line. GOV.UK keeps 19px on phones, and its version 6 made small-screen text larger to improve legibility and accessibility ([GOV.UK](https://design-system.service.gov.uk/styles/type-scale/), Documented).
> - **How it works:** two named text roles, "reading" and "data". A page chooses by content, not by taste. Sizes in rem so browser zoom and user font settings work.
> - **Why it helps:** USWDS sets 16px as the floor for body copy ([USWDS](https://designsystem.digital.gov/components/typography/), Documented). The advantage of dark-on-light text grows as text gets smaller, a sign that small sizes are where reading is most fragile ([NN/g summary of Piepenbrock 2013](https://www.nngroup.com/articles/dark-mode/), Tested, secondhand).
> - **When it fails:** 19px in a 32-row table wastes a laptop screen. 13px instructions on a phone in a barracks room are too small.
> - **For VITAL:** in `template.html` I counted 214 `font-size` declarations with 21 different values. 181 of them (85%) are under 16px: 14px appears 78 times, 13px 46 times, 16px 11 times (Observed in source; `font:` shorthand not counted, and the 3D screens are included). Set task steps, conditions, standards, coach text and debrief text at 16 to 18px; keep 14px for tables and labels; cut to about eight sizes. **Both. Small to medium.**

> **2. Reading columns are capped; tool pages are not**
> - **Where seen:** USWDS aims for 45 to 90 characters with 66 as a target ([USWDS](https://designsystem.digital.gov/components/typography/), Documented). VA caps paragraphs at 72ex ([VA](https://design.va.gov/foundation/typography), Documented). Observed medians: Red Cross 53, NHS 66, MSF 72, VA 76, Headspace 79, Butterfly 90, Linear 99.
> - **How it looks:** a 600 to 720px text column, left aligned, with empty space or a side panel beside it.
> - **How it works:** one CSS `max-width` in `ch` on text blocks only. Tables and card grids keep the full width.
> - **Why it helps:** in a two-experiment study, long 100-character lines were read faster than 25-character lines, comprehension stayed the same, and readers judged about 55 characters easiest ([Dyson and Kipping 1998](https://journals.uc.edu/index.php/vl/article/view/5671), Tested; old, and the abstract gives no sample size). **So the narrow column is about comfort, not speed.**
> - **When it fails:** a narrow column around a table forces sideways scrolling.
> - **For VITAL:** cap Task page, Help, About and debrief paragraphs at 66ch. **Both. Small.**

> **3. One spacing scale, built on 4**
> - **Where seen:** Carbon, Fluent, Polaris and Primer all include 4, 8, 12, 16, 24 and 32 (Documented, Table 1).
> - **How it looks:** 8 to 12px inside a control, 16 to 24px inside a card, 48 to 96px between page sections.
> - **How it works:** named variables. Carbon moves up or down the scale at breakpoints and asks teams to avoid off-scale values ([Carbon](https://carbondesignsystem.com/elements/spacing/overview/)).
> - **Why it helps:** consistency and speed of building. I found no controlled study showing that a 4 or 8 grid helps users; treat it as good housekeeping (Opinion).
> - **When it fails:** using one gap everywhere. Equal gaps remove the grouping that spacing is meant to show.
> - **For VITAL:** adopt 4, 8, 12, 16, 24, 32, 48, 64, 96 as variables, and use at least double the space between groups as inside them. **Both. Medium.**

> **4. Corners and shadows say how a thing behaves**
> - **Where seen:** Atlassian ties radius to role: 4px tags, 6px buttons and inputs, 8px cards, 12px modals ([Atlassian](https://atlassian.design/foundations/radius), Documented). NHS, VA and Butterfly buttons use 4px; Apple Health tiles 28px (Observed).
> - **How it looks:** small parts get small corners and large containers larger ones. Shadows are rare: Apple Health, IBM Products and Garmin's main page areas use flat color or a thin line instead (Observed).
> - **How it works:** shadow is reserved for things that float, such as menus and dialogs. Flat panels use a line or a tint.
> - **Why it helps:** Documented practice only. I found no test showing one radius performs better. **Radius is fashion and brand voice.**
> - **When it fails:** one large radius plus a soft shadow on every box is the common template look (see finding 9).
> - **For VITAL:** today's scale is 8, 14, 20, 24 and pill, so most boxes are very round. For A, use 6 for inputs and buttons, 10 for cards, 16 for dialogs, and drop shadows on anything that does not float. **Both. Small.**

> **5. Status needs shape and words, and GO must differ from NO-GO in fill**
> - **Where seen:** Carbon says status must combine symbol, shape, color and text, asking for at least three in one place and at least two in another, so the page disagrees with itself ([Carbon status indicators](https://carbondesignsystem.com/patterns/status-indicator-pattern/), Documented). Apple and NHS both say never to rely on color alone ([Apple color](https://developer.apple.com/design/human-interface-guidelines/color), [NHS colour](https://service-manual.nhs.uk/design-system/styles/colour), Documented).
> - **How it looks:** Carbon: red danger, orange or yellow warning, green normal, gray not started. It warns that more than five or six indicators on one view overwhelm people.
> - **How it works:** chip = icon + word + color. The word is real text, so screen readers get it. Where no action is needed, use plain text instead of a chip.
> - **Why it helps:** about 1 in 12 men have color vision deficiency, most often red-green ([National Eye Institute](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/color-blindness), Tested; one population figure, and MedlinePlus says rates are lower outside Northern European ancestry).
> - **When it fails:** chips on every row and every heading become noise, which is one of the rejected looks.
> - **For VITAL:** measured today, GO `#0F7042` and NO-GO `#B82E26` have almost identical lightness (1.01:1). Their distance falls from 26 for normal vision to about 8 for red-green color blindness, and NO-GO against due amber falls to 1.6. Make **NO-GO a solid red block with white text and an X**, and **GO a pale green chip with dark green text and a check**: the lightness contrast becomes 5.46:1 and the distance stays above 42 in every simulation. **Both. Small.**

> **6. Form outlines must be visible**
> - **Where seen:** WCAG 1.4.11 asks for 3:1 where a border is what identifies an input ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), Tested as a standard, level AA). Purely decorative card borders are not clearly covered.
> - **How it looks:** W3C's own example is a `#767676` border.
> - **How it works:** one variable for control outlines, a lighter one for decoration.
> - **Why it helps:** people with low vision, dim screens and glare.
> - **When it fails:** applying 3:1 outlines to every card makes a page look like a form.
> - **For VITAL:** `--border-2` (`#C9C5BB`) is the outline on inputs and selects and measures **1.72:1 on white and 1.59:1 on the page**, so it misses 3:1. The white input fill does not rescue it, because white on the off-white page is almost no contrast. `#8C877B` measures 3.58 and 3.31 and keeps the warm tone. Add a separate `--control-border` variable so cards stay soft. **A. Small.** B looks below already meet it.

> **7. Neutral plus one accent, with color saved for meaning**
> - **Where seen:** Linear, Vercel and IBM Products are almost all neutral with one strong button color (Observed). Apple Health and Headspace instead give each subject its own full-area color (Observed).
> - **How it looks:** Linear text `#F7F8F8` on `#08090A`; Vercel ink `#171717` on `#FAFAFA`; IBM ink `#161616` on white with blue `#0F62FE`. Apple Health uses seven pale tints, one per topic.
> - **How it works:** Apple's rule is not to use one color for two meanings, and to use a background color to give a sense of place, not as decoration ([Apple color](https://developer.apple.com/design/human-interface-guidelines/color), Documented).
> - **Why it helps:** when color is rare, status color stands out. This is reasoning from guidance, not a test I found (Opinion).
> - **When it fails:** neutral plus black buttons plus off-white is now a crowded look. Vercel's page measured nearly the same recipe as VITAL's current one: off-white ground, ink-black pill button, tight sans headline.
> - **For VITAL:** keep one accent in A. In B, use area color for place and never reuse green, red or amber for it. **Both. Small to medium.**

### Inferences
- Systems differ mainly in personality settings (font, radius, accent), not in structure. A new look for VITAL can therefore be a variable swap plus a few layout changes, without touching ids or event names.
- 4-pixel spacing, 14 to 19px text and 3:1 outlines are safe to copy. Radius, weight and accent hue are free choices.

### Gaps
- Several cells above say "Not read". They were not checked, which is different from the system having no rule.
- Material 3 Expressive's added shapes and type styles were not readable: m3.material.io returned only a page title.

## Key question 2: Motion

### Takeaway
Published numbers cluster tightly: **about 100ms for feedback, 150 to 250ms for things appearing, 300 to 400ms only for large moves**. Colors and opacity change often; position moves rarely. Turning motion off should make changes instant, not broken.

### Cited findings

| Source | Small feedback | Panels, menus, dialogs | Largest | Easing |
|---|---|---|---|---|
| [Carbon](https://carbondesignsystem.com/elements/motion/overview/) | 70, 110ms | 150, 240ms | 400; 700 for background dimming | standard `cubic-bezier(.2,0,.38,.9)`, entrance `(0,0,.38,.9)`, exit `(.2,0,1,.9)` |
| [Material 3](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md) | 50 to 200ms | 250 to 400ms | 450 to 1000ms | Also springs: damping 0.9 for movement, 1 for color, so color never bounces |
| [Fluent 2 tokens](https://unpkg.com/@fluentui/tokens/lib/global/durations.js) | 50, 100, 150ms | 200, 250, 300ms | 400, 500ms | ease `(.33,0,.67,1)` |
| [Atlassian](https://atlassian.design/foundations/motion/) | 50 to 150ms | 150 to 400ms; menu 150, dialog 250 | 400ms | entrance `(0,.4,0,1)`, exit `(.6,0,.8,.6)` |
| [Polaris tokens](https://unpkg.com/@shopify/polaris-tokens/dist/css/styles.css) | 50, 100, 150ms | 200 to 300ms | 500ms | out `(.19,.91,.38,1)` |
| [NN/g, 2020](https://www.nngroup.com/articles/animation-duration/) | about 100ms | 200 to 300ms, exits a little faster | 400ms; 500 feels slow | ease-out for entrances |

> **8. Quick, quiet, and optional motion**
> - **Where seen:** table above (Documented). Observed hover timings: IBM 70 to 150ms, Linear and Vercel 100 to 160ms, Apple about 320 to 340ms, MSF 350ms.
> - **How it looks:** a background or text color fades. Menus slide a few pixels while fading in.
> - **How it works:** Apple advises against adding motion to things people do often, and wants people able to act without waiting for an animation ([Apple motion](https://developer.apple.com/design/human-interface-guidelines/motion), Documented). With reduced motion set, Atlassian switches changes to instant (Documented).
> - **Why it helps:** WCAG 2.3.3 (level AAA) asks that movement triggered by interaction can be turned off unless essential; color and opacity fades do not count as movement ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), standard). The millisecond numbers themselves rest on expert judgment: NN/g gives no trial data for them (Opinion).
> - **When it fails:** bounce, count-up numbers, and scroll effects that delay content. Headspace's headline was caught mid-swap in my capture, so its first line was unreadable at that moment (Observed).
> - **For VITAL:** four variables: 100ms press and hover, 160ms small reveal, 240ms panel or dialog, 0ms with reduced motion. Exits at about two thirds of the entrance. No counting numbers, no confetti, no scroll reveals. The stylesheet today has timings from 0.12s up to 1.2s; check which of the 0.6 to 1.2s ones are loops and shorten the rest. **Both. Small.**

### Gaps
- Fluent's motion page and the Material web page give no numbers in readable form. The values come from their public code.

## Key question 3: What is evidence and what is fashion?

### Takeaway
Contrast, status redundancy, simple and familiar page structure, and dark text on light for reading have real support. Corner radius, grid base, font brand, dark heroes, glass and bento boxes are fashion.

### Cited findings

| Choice | Verdict | Support |
|---|---|---|
| Text contrast of 4.5:1, control outlines 3:1 | **Standard** | [W3C](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html); [NHS summary of both ratios](https://service-manual.nhs.uk/design-system/styles/colour) |
| Status not by color alone | **Standard, plus prevalence data** | Finding 5 |
| Simple, familiar layout | **Tested** | Finding 10 |
| Dark text on light for reading | **Tested** | Light mode was better for acuity and proofreading in younger and older adults; no difference in fatigue ([NN/g review](https://www.nngroup.com/articles/dark-mode/)). NN/g advises light by default and dark as a choice. A 2024 online study found the better mode varies by person ([While and Sarvghad](https://arxiv.org/abs/2409.10841)) |
| Line length | **Tested, mixed** | Finding 2 |
| One "most legible" font | **Not supported** | 352 people, 16 fonts: fastest against slowest font differed by 35% per person, no font won for everyone, and preference did not predict speed ([Wallace et al. 2022](https://jeffhuang.com/papers/Readability_TOCHI22.pdf), read through search extracts) |
| Bigger, bolder key button | **Tested by its maker** | Finding 11 |
| Motion timings, 4px grid, radius | **Convention** | Findings 3, 4, 8 |
| Glass, glow, gradient, bento, always-dark | **Fashion** | Finding 9 |

> **9. The generic look can be counted, and VITAL's current look shares some of it**
> - **Where seen:** a developer checked 1,590 startup pages for about 16 patterns in code: 22% had four or more ([Krebs, April 2026](https://adriankrebs.ch/blog/design-slop/), Tested informally; self-reported 5 to 10% false positives, and it measures what one author considers AI-like).
> - **How it looks:** Inter for everything, purple accents, gradients, badge above the headline, colored card edges, identical icon cards, numbered 1-2-3 steps, stat rows, glass panels. In a [500-page subset](https://www.gigazine.net/gsc_news/en/20260423-design-slop): gradients 28%, always-dark 20.3%, templated feature grids 20.1%, glass 17.1%, and a font group of Space Grotesk, Instrument Serif, Geist, Syne and Fraunces 15.8%.
> - **How it works:** not a usability fault. It costs distinctiveness, and possibly trust that a person made the page (Opinion; no trust test found).
> - **Why it helps to know:** the fix is subject matter: things only this product has.
> - **When it fails:** avoiding a pattern that is right for the job. Numbered steps are fine when order truly matters.
> - **For VITAL:** by its own description A uses Inter throughout and a three-step "How it works" on the landing page. Off-white with ink-black pills is also Vercel's recipe. What nobody else has is the 3D patient, 32 named tasks, task numbers and a two-word verdict. Lead with those. **Both. Medium.**

> **10. Simple and typical wins the first glance**
> - **Where seen:** 119 real website screenshots rated after exposures from 17ms to 1 second ([Tuch et al. 2012](https://research.google/pubs/the-role-of-visual-complexity-and-prototypicality-regarding-first-impression-of-websites-working-towards-understanding-aesthetic-judgments/), Tested; 2012, before today's phone-first pages).
> - **How it looks:** few elements, and a layout people expect from that kind of site.
> - **How it works:** low complexity counts within 17ms; typicality catches up as people look longer. The two interact: complex designs lose even when familiar, and odd ones lose even when simple ([Google summary](https://research.google/blog/users-love-simple-and-familiar-designs-why-websites-need-to-make-a-great-first-impression/)).
> - **Why it helps:** it measures appeal, not learning or task success.
> - **When it fails:** as an excuse for sameness. It limits layout novelty, not color, type or picture choice.
> - **For VITAL:** let Direction B be new in color, type and pictures, and ordinary in structure: navigation where people expect it, one headline, one main button. **Both. Small.**

> **11. One big obvious action**
> - **Where seen:** Google's Material 3 Expressive research: 46 studies, more than 18,000 people. Key elements were spotted up to four times faster, with the four-times case being a larger Send button ([Google Design](https://design.google/library/expressive-material-design-google-research), Tested, by the company selling the design and without full methods). A separate Google paper with 48 people and 10 apps reports 33% faster ([Google Research](https://research.google/pubs/usability-hasnt-peaked-exploring-how-expressive-design-overcomes-the-usability-plateau/), abstract through search only).
> - **How it looks:** size, a filled high-contrast container, and space around the main action.
> - **How it works:** size and containment do the work, not decoration.
> - **Why it helps:** people over 45 found key elements about as fast as younger ones.
> - **When it fails:** Google itself reports lower usability when text labels were removed and when a familiar list became loose artwork, and says the style may not suit something like banking. The style also scored as playful and rebellious, which VITAL has rejected.
> - **For VITAL:** take the big labeled button (56px high, one per view: "Start Evaluation"), leave the bouncy shapes. **Both. Small.**

**Trends for 2025 to 2026 (all Opinion).** Roundups name saturated palettes ([Figma](https://www.figma.com/resource-library/web-design-trends/)), oversized type and 3D ([IONOS](https://www.ionos.com/digitalguide/websites/web-design/webdesign-trends/)) and a rougher, handmade reaction to polish ([Wix Studio list via Stacker](https://stacker.com/stories/technology/biggest-web-design-trends-2026)). Apple's Liquid Glass is meant for floating controls only, used sparingly and kept out of the content layer ([Apple materials](https://developer.apple.com/design/human-interface-guidelines/materials), Documented).

### Inferences
- Likely to date badly: glass panels, glowing dark heroes, gradient text, bento grids of unrelated facts, giant type with nothing to say.
- Likely to last: large plain headings, flat color, real pictures, visible outlines, data shown as data.
- NN/g's dark mode review and its photo article are from 2020 and 2010. They are old, but I found nothing newer that overturns them.

### Gaps
- No study found that links a health or training site's visual style to how well people learn from it.

## Key question 4: How do serious health and training brands look distinctive?

### Takeaway
They pick one strong idea and repeat it: NHS a color, MSF the picture and a condensed headline, the Red Cross hands-on photos, Butterfly the device itself, Apple Health a color per topic. None of them needs a mascot, and the medical-education page shows the skill being done.

### Cited findings

> **12. Show the real act, person or object**
> - **Where seen:** the [British Red Cross first-aid page](https://www.redcross.org.uk/first-aid/learn-first-aid) shows a helper tilting a casualty's head and a bandaged hand, 1080px wide, with a white square text box laid over the photo (Observed). [MSF](https://www.msf.org/) opens on a full-width field photo with a 72px condensed white headline (Observed). [Butterfly](https://www.butterflynetwork.com/) shows the probe on black (Observed).
> - **How it looks:** large photo, square corners, one text box, one solid accent (Red Cross `#D0021B`, MSF `#EE0000`, Butterfly blue `#2779FF`).
> - **How it works:** text sits on a solid plate, not directly on the busy photo. MSF puts white text straight on the photo and it is harder to read over the pale vests.
> - **Why it helps:** eye tracking found people ignore filler photos and study pictures that carry information, such as real staff and comparable products ([NN/g, 2010](https://www.nngroup.com/articles/photos-as-web-content/), Tested; old, no sample size given, marked reviewed August 2026).
> - **When it fails:** weight. Headspace's home page pulled at least 32.7 MB (Observed). Uniform-and-sunset hero shots would land on the rejected military-brochure look.
> - **For VITAL:** use its own 3D patient, kit and hands as the only pictures, each showing the task it links to. **Both. Medium.**

- NHS builds identity from a few plain rules: blue header `#005EB8`, pale grey page `#F0F4F5`, ink `#212B32`, a yellow `#FFEB3B` focus mark ([NHS colour](https://service-manual.nhs.uk/design-system/styles/colour), Documented; page Observed).
- VA.gov pairs a flag banner, a navy header `#162E51`, Public Sans and blue underlined links (Observed).
- Oscar Health is one of VITAL's named references, but the site refused the automated visit, so nothing about its real pages is claimed here.

### Inferences
- **A navy header with Public Sans and a top banner reads as a U.S. government site.** VITAL must not look official, so no Direction B look uses that combination, even though the fonts and guidance are free to use.
- Red is a brand color for MSF and the Red Cross. VITAL cannot do that, because red means NO-GO. The red cross emblem itself is legally protected in many countries and should not be used; That is general knowledge; I did not research the law.

## Key question 5: Direction B looks

### Takeaway
Four looks, each built from something true about the product: **Signpost** (finding the way), **Bench** (measuring), **Hands On** (the patient), **Surgical Light** (the lit patient in a calm dark room). I would mock up **Surgical Light** and **Bench** first: they are the furthest apart and need no new photography.

### Shared rules for all four
- **Status, same logic everywhere.** Fill, shape, icon and word all differ.

| State | Look | Contrast |
|---|---|---|
| GO | pale green chip `#DDEFE4`, dark green `#0B6B3A` text, check icon | 5.52 |
| NO-GO | solid red block `#B3261E`, white text, X icon | 6.54 |
| Due soon | pale amber chip `#FFF1CC`, brown `#7A4B00` text, clock icon, and the date in words | 6.60 |
| Overdue | same amber, solid outline, "Overdue 12 days"; never red, because red means NO-GO | 6.60 |
| Not started | plain grey text `#4A5358`, empty circle, no chip | 7.87 |

- Only chips that ask for action are filled; a finished, current task can show plain "GO" text with a check.
- Reading text is dark on light in every look. Dark areas hold only headings, numbers and buttons.
- Motion: 100 / 160 / 240ms, all instant with reduced motion.
- Fonts are all under the SIL Open Font License (license files checked in the [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl)) and can be self-hosted. Sizes below are Latin WOFF2 files, measured. For comparison, today's embedded font CSS is 185.9 KB.
- "Training aid" wording and the prototype strip stay in all four.

| | Signpost | Bench | Hands On | Surgical Light | Today (A) |
|---|---|---|---|---|---|
| Ground | white, one color panel | cool grey | white and pictures | deep teal with a light panel | warm off-white |
| Type | Overpass | B612 | Barlow Condensed, Archivo | Figtree | Inter |
| Corners | 4 | 2 | 0 | 24 | 8 to 24 |
| Density | medium | high | low | low to medium | medium |
| Main device | color = where you are | 32-mark scale | large picture | pool of light | white cards |

---

### B1. Signpost

**Idea:** a well-signed hospital: you always know where you are and which way to go.

- **References:** [NHS](https://www.nhs.uk/conditions/asthma/) (plain words, big headings), [Apple Health](https://www.apple.com/health/) (one color per area). Principle taken: color as place. Not taken: the NHS blue bar, Frutiger, Apple's wedge shapes.
- **Color:**

| Use | Text on ground | Ratio |
|---|---|---|
| Page text | `#15191C` on `#FFFFFF` | 17.68 |
| Secondary text | `#4A5358` on `#FFFFFF`; on grey `#EEF1F2` | 7.87; 6.93 |
| Home panel, charcoal | `#FFFFFF` on `#22282B` | 14.93 |
| Tasks panel, cobalt | `#FFFFFF` on `#2B55B5` | 6.84 |
| Practice lanes panel, plum | `#FFFFFF` on `#7A2E63` | 8.76 |
| My training panel, ocean | `#FFFFFF` on `#005F7F` | 7.13 |
| Help and About panel, stone | `#FFFFFF` on `#5E5142` | 7.69 |
| Links and selected rows | `#2B55B5` on `#E6ECFA` | 5.78 |
| Control outline | `#7B868B` on `#FFFFFF` | 3.73 |
| Keyboard focus | `#15191C` on `#FFDD33` | 13.17 |

- **Type:** [Overpass](https://github.com/google/fonts/tree/main/ofl/overpass) (variable, 38.3 KB), drawn from U.S. highway sign lettering. Page name 56/60 w700, section 28/34 w700, row title 20/26 w600, body 17/26 w400, label 14/20 w600. No all-caps labels.
- **Space and shape:** 8, 16, 24, 40, 64; corners 4px; no shadows; 2px rules only between list groups.
- **Pictures:** flat single-color body-region pictograms in one stroke weight, plus the 3D patient on the landing page. No characters or faces.
- **Motion:** 160ms panel color change between sections; arrows shift 4px on hover. Nothing else moves.
- **Status:** shared chips as square 4px tags at the right end of each row.
- **Landing:** left third is a solid cobalt panel, full height, with the wordmark, the headline and a white "Request access" button. The right two thirds hold the 3D patient on white. Below is a plain directory of what is inside, each line with an arrow.
- **Home:** charcoal panel (320px wide on a laptop, 96px tall on a phone) with the greeting and one large line: next task, reason, "Start". To the right, two lists: "Due" and "Recent".
- **Tasks:** cobalt panel with "Tasks", "32" and the search box. To the right, a floor-directory list grouped by body area, 64px rows: pictogram, title, task number, status. `catalog.js` already stores a `region` for each playable task (head, chest, torso, thigh and so on). Showing region as a heading is a display choice Sam should approve, since it must not look like a doctrine category.
- **Risks:** five area colors is the most color of any look, and plum and ocean look similar to some color-blind users (distance 4.8), so the section name must always be printed on the panel. A cobalt panel placed as a top bar would drift toward NHS and VA; keep it as a side panel.
- **Near which rejection:** toy or playful, if the pictograms get cute. Otherwise clear.

---

### B2. Bench

**Idea:** a precise measuring instrument that records what you did, no more and no less.

- **References:** [IBM Products](https://www.ibm.com/products) (square, thin lines, filters beside results), [Garmin](https://www.garmin.com/en-US/) (readings on a small dark face), [Linear](https://linear.app/) (quiet density). Principle taken: numbers are the ornament. Not taken: IBM blue, Plex and the stripe pattern.
- **Color:**

| Use | Text on ground | Ratio |
|---|---|---|
| Page text on chassis grey | `#14212B` on `#E4E9EC` | 13.39 |
| Page text on panel | `#14212B` on `#F7F9FA` | 15.51 |
| Secondary, chassis; panel | `#465561` on `#E4E9EC`; `#F7F9FA` | 6.28; 7.28 |
| Main button, petrol | `#FFFFFF` on `#00586B` | 8.05 |
| Links | `#00586B` on `#F7F9FA` | 7.62 |
| Readout numbers on slate | `#E6F0F2` on `#1E323D` | 11.47 |
| Readout labels on slate | `#A9C0CA` on `#1E323D` | 7.02 |
| GO on slate | `#7FD6A4` on `#1E323D` | 7.64 |
| NO-GO on slate, as a solid block | `#14212B` on `#FFB0A6` | 9.37 |
| Selected row | `#14212B` on `#D5E6EB` | 12.75 |
| Control outline | `#75858F` on `#F7F9FA` | 3.61 |

- **Type:** [B612](https://github.com/google/fonts/tree/main/ofl/b612) regular and bold (about 21 KB each) for everything, and B612 Mono (18.8 KB) for task numbers, times and dates only. Airbus commissioned it for cockpit screens; that is a design claim, not proof that it reads better here. Page title 32/40 w700, panel title 18/26 w700, reading text 16/26, table 14/20, readout 44/48. It runs wide, so check long task titles early.
- **Space and shape:** 4, 8, 12, 16, 24, 32; corners 2px; 1px lines; no shadows except open menus.
- **Pictures:** 3D patient on flat slate with thin leader lines to interface features ("your tools", "live vitals"), never to anatomy claims.
- **Motion:** 100ms color changes; a table row opens in 160ms. Numbers appear in place and never count up.
- **Status:** the signature piece is a **32-mark scale**: one mark per task in list order. GO is a tall solid mark, due is a tall mark with a gap in the middle, NO-GO is a wide block, not started is a short thin line. Height and shape carry the meaning, color repeats it, and a text line underneath says the same thing: "GO on 14, NO-GO on 2, 3 due, 13 not started" (example figures).
- **Landing:** slate stage across the top with the 3D patient, headline on the left, "Request access" in petrol on a light plate. Below is a real task record at full size, to show what honest feedback looks like.
- **Home:** the 32-mark scale across the full width, then two columns: next task with its reason and "Start", and a dated table of what is due.
- **Tasks:** a real table with a sticky header, 44px rows, columns for title, task number, last result, date and due, and a filter column on the left. On a phone each row becomes two lines.
- **Risks:** cold, and too dense for a new user. Too close to IBM if blue is used. B612 is only made in two weights.
- **Near which rejection:** generic dashboard. It stays clear by using one scale and one table instead of a grid of number cards. "Hairline rules everywhere" is the second watch point.

---

### B3. Hands On

**Idea:** the patient fills the page and everything else stands back.

- **References:** [MSF](https://www.msf.org/) (full picture, condensed headline), [British Red Cross first aid](https://www.redcross.org.uk/first-aid/learn-first-aid) (hands doing the skill, text on a plate). Patagonia was the planned reference but served a maintenance page. Principle taken: the picture is the content. Not taken: red accent, letterspaced caps, serif text.
- **Color:**

| Use | Text on ground | Ratio |
|---|---|---|
| Text | `#101314` on `#FFFFFF` | 18.66 |
| Secondary | `#4D5457` on `#FFFFFF` | 7.72 |
| Headline plate on a picture | `#FFFFFF` on `#101314` | 18.66 |
| Main button and links, nitrile blue | `#FFFFFF` on `#2340B0`, and reversed | 8.64 |
| Button hover | `#FFFFFF` on `#1A3190` | 11.13 |
| Quiet band | `#101314` on `#E3E9F7` | 15.34 |
| White text on a 72% ink overlay, worst case over white | `#FFFFFF` on `#535556` | 7.50 |
| Control outline | `#798286` on `#FFFFFF` | 3.93 |

- **Type:** [Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) 600 for headlines (21.4 KB), [Archivo](https://github.com/google/fonts/tree/main/ofl/archivo) variable for all else (35.2 KB). Headline 80/80 on a laptop and 44/46 on a phone, section 36/40, body 17/27, label 14/20. Sentence case only.
- **Space and shape:** 8, 16, 32, 64, 96; corners 0; no shadows. Text plates overlap a picture's lower edge by 32px.
- **Pictures:** close views of the 3D patient, kit and gloved hands, all from one camera height with one light, so the set looks made and not collected. Real photos only if Sam owns them and no person is identifiable without consent. Weight limit: first picture under 150 KB, thumbnails under 15 KB, everything below the fold loaded late.
- **Motion:** pictures do not move. 240ms fade when one picture replaces another; 100ms on buttons.
- **Status:** the shared chips as square blocks on the plate, never directly on a picture.
- **Landing:** patient picture edge to edge at about 80% of the first screen, black plate at lower left with the headline, one sentence and a nitrile blue "Request access". Below, three wide pictures, each a real moment: practice, verdict, what to fix.
- **Home:** one large picture of the next task with a plate: title, task number, why it is next, "Start". Beneath it, a plain text list of what is due. No number cards.
- **Tasks:** a picture index: rows with a 160 x 100 view of the body area, title, number and status. A "text only" switch gives a compact list, which also suits slow Wi-Fi.
- **Risks:** heaviest look, and it depends on good pictures. With weak renders it looks cheap. Condensed type is for headlines only.
- **Near which rejection:** military brochure, if it uses uniforms, flags or dramatic field shots. Keep to patient, kit and hands.

---

### B4. Surgical Light

**Idea:** a calm operating room: the room is dim, the light is on the patient and on your next step.

- **References:** [Butterfly](https://www.butterflynetwork.com/) (device lit on a dark ground), [Apple Health](https://www.apple.com/health/) and [Headspace](https://www.headspace.com/) (whole areas of flat color, large corners). Principle taken: one lit area per page. Not taken: black with blue glow, cartoon faces.
- **Color:** surgical-drape teal, not black, and no neon.

| Use | Text on ground | Ratio |
|---|---|---|
| Headings and buttons on drape | `#F2FAF7` on `#0E4744` | 9.88 |
| Secondary on drape | `#B9D6D0` on `#0E4744` | 6.78 |
| Text on raised drape | `#F2FAF7` on `#17605B` | 6.92 |
| Reading text on the lit panel | `#0C2B29` on `#F3F8F6` | 14.05 |
| Secondary on the lit panel | `#3F5F5B` on `#F3F8F6` | 6.52 |
| Main button on drape | `#0C2B29` on `#F3F8F6` | 14.05 |
| Main button on the lit panel | `#FFFFFF` on `#17605B` | 7.34 |
| Mint highlight | `#0C2B29` on `#BFE3D8` | 10.91 |
| Control outline | `#6B8782` on `#F3F8F6` | 3.62 |

- **Type:** [Figtree](https://github.com/google/fonts/tree/main/ofl/figtree) variable (19.5 KB, the lightest option). Headline 60/64 w600, page title 40/46 w600, section 24/32 w600, body 17/28, label 14/20 w500.
- **Space and shape:** 8, 16, 24, 40, 72; lit panel corners 24px, buttons pill, inputs 12px. No shadows: the change from dark to light does that work.
- **Pictures:** the 3D patient under a soft overhead light, with the light falling off into teal. That light is part of the rendered picture, not a CSS gradient or glow.
- **Motion:** on page change the lit panel fades in over 240ms. In the simulation the same teal surrounds the scene, so entering and leaving a task feels like one place.
- **Status:** the shared chips, on the lit panel only. Green text next to teal is too close (distance about 11), so GO never sits directly on the drape.
- **Landing:** full drape ground, patient lit at right, headline and a light pill button at left. A lit panel rises from the bottom edge with "How it works" as three plain sentences.
- **Home:** drape at the top with the greeting and the next task in large type with one light button. The lit panel below holds the due list, recent results and dates.
- **Tasks:** search and filters on the drape; the lit panel holds the list in two columns of borderless rows separated by space, with a small lit view of the body area.
- **Risks:** a large dark area looks heavy on weak laptop screens. If body text creeps onto the drape, reading gets harder. Teal is a common health color, so the lit patient has to carry the identity.
- **Near which rejection:** the sage banner already in A is a pale cousin, so this can read as A turned up. It nears toy or playful only if corners and copy go soft. It is not glass or glow.

---

### Inferences
- **Best fit by page:** Bench is strongest for Tasks and My training, Surgical Light for landing and the simulation, Signpost for finding things, Hands On for first impression.
- They should not be blended. Each depends on one device being repeated.
- All four can be delivered as a set of CSS variables, one font swap and new markup around the same ids. Effort: medium per mock-up, large for a full move of the site.

### Gaps
- None of these has been tested with medics. A quick test: show each landing page for five seconds, then ask what the site is for, whether it looks official, and what they would press.

## The five changes I would make first

1. **Make GO and NO-GO differ by fill, shape and word**, not only by green and red (finding 5). Small. Both.
2. **Darken input outlines to 3:1** with a separate control-border variable, for example `#8C877B` (finding 6). Small. A.
3. **Raise reading text to 16 to 18px and cap it at 66 characters**; cut 21 or more text sizes to about eight (findings 1 and 2). Small to medium. Both.
4. **Replace generic decoration with the product's own material**: the 3D patient, the 32 tasks and task numbers, on the landing page and Home (findings 9 and 12). Medium. Both.
5. **Mock up Surgical Light and Bench** as landing, Home and Tasks pages, and compare them with A side by side. Medium. B.

## What I could not verify

- **Sites that refused the automated visit** (recorded, not worked around): Oscar Health (403), RNLI (blocked), Dräger (challenge page). Patagonia showed a maintenance page. Those are not used as evidence.
- **Material 3 Expressive** shapes and type, and the m3.material.io look itself: the site returned no readable text and was not captured. Token values come from Google's public code, the web set being an older release.
- **Salesforce Lightning 2**, the current generation: only first-generation tokens were read. USWDS, GOV.UK, NHS and VA spacing, and most systems' elevation and dark-theme values, were not read.
- **Study details:** Wallace 2022, the 48-person Google paper and the color-blindness page were read through search extracts. The PNAS line-length article was blocked by a browser check and is not used.
- **Whether A's three-step section and cards really look generic to users.** That is my reading of its written description, not a test.
- **No live check of VITAL's pages.** Colors come from its theme document, and text sizes and timings from `template.html`.
- **Capture mistake:** a wrong scroll setting on the Red Cross page kept one extra browser running for several minutes until I stopped it. Load-time figures taken by anyone on this machine at about 22:03 to 22:07 may be slower than normal. I make no load-time claims here.
