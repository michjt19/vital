# Area 2: Accounts and forms

Researched 2026-12-25. Evidence labels follow section 5 of the brief: **Observed**, **Documented**, **Tested**, **Opinion**. "Observed" means I loaded the public page that day at 1440 x 900 (or 390 x 844 for mobile) and measured it. Nothing was typed into or submitted on any company's site, so error states on those sites were **not** seen; error behavior comes from published guidance.

Facts about VITAL's own pages come from the coordinator's description and from reading the project source (`template.html`, `src/main.js`, `src/authmsg.js`, `src/tour.js`, `supabase/config.toml`). They were **read, not run**.

## Short answers to the key questions

| Question | Answer | Strength |
|---|---|---|
| Email-first or one page? | One page. Email-first exists to route people to different sign-in methods. VITAL has one method | Observed both; no test found comparing them |
| What do the standards say about passwords? | NIST: length over complexity, 15 characters when a password is the only factor, allow password managers, show-password and paste. WCAG 2.2: never block paste or autofill | Standard |
| One column or two? | One column. A pair on one line is fine only when the two form one thing | Tested (shopping sites) |
| When should a form complain? | On submit, always. On leaving a field, only for email and password. Never while the person is still typing. Clear the message as soon as it is fixed | Sources disagree, see finding 8 |
| What must a waiting page say? | What was sent, what happens next, when, how you will hear, who to contact | Documented |
| Do tours work? | A 70-person study found no gain from reading an intro tutorial, and tasks felt harder | Tested, with limits |
| Settings: save button or instant? | Instant for single choices, a named Save button for typed fields, kept apart. VITAL already does this | Expert guidance |

## Verdict on VITAL's current Register page

| Choice today | Verdict | Why |
|---|---|---|
| Title "Request an account.", button "Request access" | **Keep** | Names the real action. Better than Login.gov's "Submit". web.dev advises naming the button after its action |
| Labels above fields | **Keep** | Seen on GitHub, Stripe, Login.gov, Notion; advised by web.dev and NN/g |
| Rank and MOS side by side | **Acceptable, not ideal** | Baymard found 2-3 inputs on a line are fine when they form one thing. Rank and MOS are two separate facts |
| Password and Confirm side by side | **Change** | Remove Confirm and add a Show control (finding 3) |
| MOS dropdown | **Change** | The source list has exactly one entry, 68W. A menu with one choice is a wasted step (finding 9) |
| Rank dropdown (23 choices) | **Keep the control, group the list** | The value must be exact and the list is known; long flat menus are hard to scan (finding 9) |
| Password rule only in the placeholder | **Change first** | It disappears on the first keystroke, exactly when it is needed (finding 4) |
| Example placeholders (name, unit, email) | **Keep the unit example but move it under the label; drop the name one** | Placeholders can be mistaken for filled-in answers |
| Privacy paragraph above the button | **Keep** | Says what is stored and who sees it. Move the reason for rank, MOS and unit up beside those fields (finding 10) |
| No show-password | **Add** | NIST, GOV.UK, WCAG notes and web.dev all advise it |
| Left panel, 320 px | **Neutral** | None of the nine sites I could view uses a side panel on these pages, but I found no evidence against one. The message about approval is already in the subtitle, so nothing is lost if it goes |
| Column width 420 px | **Keep** | Inside the range measured below |

## What the sites measured (Observed, 2026-12-25)

| Page | Column or card | Field height | Main button | Password | Notes |
|---|---|---|---|---|---|
| [GitHub sign-in](https://github.com/login) | 352 px fields, no card | 40 | 352 x 40, radius 6 | Same page, no Show | "Forgot password?" on the label line; passkey link at the bottom |
| [Stripe sign-in](https://dashboard.stripe.com/login) | 540 card, radius 12 | 44 | 412 x 44, looks faded while empty | Same page, no Show | Passkey and SSO as separate buttons. At least 11.7 MB downloaded |
| [Stripe create](https://dashboard.stripe.com/register) | 540 card, 444 fields | 44 | 444 x 36, faded while empty | No confirm field | Four fields: email, full name, password, country. Blurred product behind the card |
| [Login.gov sign-in, mobile](https://secure.login.gov/) | 358 px | 48 | 358 x 52, radius 8 | Same page, "Show password" checkbox under it | Largest contentful paint 0.4 s |
| [Login.gov create](https://secure.login.gov/sign_up/enter_email) | 620 card, 460 fields | 48 | 460 x 52 | Asked on a later page | Email first, with a sentence explaining each choice |
| [Airbnb](https://www.airbnb.com/login) | 480 card, radius 32 | 55 | 432 x 48 | Asked later | One box serves both log in and sign up |
| [Notion create](https://www.notion.so/signup) | about 495 card, 360 fields | about 40 | about 360 x 40 | Asked later | Advice shown under the email field, not inside it |
| [Microsoft](https://login.microsoftonline.com/) | 440 card | 36 | 108 x 32 | Asked later | Field carries `autocomplete="username webauthn"` for passkey autofill |
| [Google, mobile](https://accounts.google.com/signin) | 342 px | 56 | 77 x 36 | Asked later | `autocomplete="username"` |
| [Apple create](https://account.apple.com/account) | 483 px | about 56 | below the first screen | Password **and** Confirm | Page is 1,820 px tall, the longest seen. First and last name share a line |

Speeds are single loads on one laptop that was running other browsers. Treat them as rough.

Not usable: GitHub's create and reset pages returned 403 to the automated visit and I went no further. LinkedIn's mobile page came back as a shrunken desktop layout, which may be an artifact of the tool, so it is not used for sizes.

---

## Findings

> **1. One narrow column, one job, one main button**
> - **Where seen:** GitHub, Stripe, Login.gov, Airbnb, Notion, Microsoft, Google, Apple (all observed, table above).
> - **How it looks:** a centered column 350 to 480 px wide, one heading of 20 to 28 px, labels of 14 to 16 px above the fields, fields 36 to 56 px tall, one filled button the full width of the fields (Microsoft and Google use a small right-aligned one). Site navigation is mostly removed; Apple and Airbnb keep theirs.
> - **How it works:** eyes and Tab key travel straight down. Everything else (other ways in, create account) sits below the main button as links or outlined buttons.
> - **Why it helps:** *Tested:* Baymard's shopping-site testing found single-column forms had fewer skipped fields, misread fields and errors. Two or three inputs on one line caused no trouble when they belonged to one thing, such as card expiry and code ([Baymard, 2023](https://baymard.com/blog/avoid-multi-column-forms)). Participant counts are not given.
> - **When it fails:** a tall single column can look longer than it is. Apple's runs to two screens.
> - **For VITAL:** Log in, Register, Reset. Keep the 420 px column. Put Password on its own line. Leave Rank and MOS together only if MOS stops being a menu. The left panel is optional: in A, keep it quiet; in B, drop it or use one still picture of the 3D patient. **Direction:** both. **Effort:** small.

> **2. A real form underneath: Enter works, autofill works**
> - **Where seen:** GitHub sign-in, observed in the page's HTML: fields inside a `<form>`, `autocomplete="username"` and `"current-password"`, a true submit button. Stripe create: `email`, `name`, `new-password`. Login.gov and Notion also carry password autocomplete values.
> - **How it looks:** nothing visible, which is the point.
> - **How it works:** pressing Enter in any field submits. The browser and password managers recognize the form, fill it, and offer to save. On phones the right keyboard appears.
> - **Why it helps:** *Documented:* web.dev says to use a `<form>` rather than a `<div>`, because screen readers, browser features and password managers depend on it, and to give fields correct `autocomplete` values ([web.dev sign-in form guide](https://web.dev/articles/sign-in-form-best-practices), undated). *Standard:* NIST says verifiers SHALL allow password managers and autofill ([SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b/authenticators)). WCAG 1.3.5 (level AA, already in 2.1) requires the purpose of fields about the user to be readable by software, and names `autocomplete` as the technique ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html)).
> - **When it fails:** other buttons inside the form must be `type="button"` or Enter may press the wrong one.
> - **For VITAL:** Log in, Register, Forgot, Reset. In the source these fields sit in `<div>`s, the buttons are `type="button"`, and there is no Enter handler, so **pressing Enter after typing a password appears to do nothing** (read in code, confirm in a browser). `regName` has no `autocomplete="name"`. Wrap each in its own `<form>`, make the main button submit, handle the submit event, keep every existing `id`. **Direction:** both. **Effort:** small.

> **3. Show the password instead of asking for it twice**
> - **Where seen:** Login.gov, "Show password" checkbox directly under the field (observed). GOV.UK password input, a separate 95 x 38 px "Show" button beside the field that changes to "Hide" when pressed (observed by clicking the [example](https://design-system.service.gov.uk/components/password-input/default/)). LinkedIn has "Show" inside the field. GitHub and Stripe sign-in show none. Stripe's create form has no confirm field; Apple's does.
> - **How it looks:** a word, not only an eye icon. GOV.UK draws a thick yellow outline on the button when it has focus.
> - **How it works:** hidden by default. Pressing toggles the field between hidden and plain text, and the label changes. On submit, set it back to hidden so the browser does not remember it as ordinary text. If a page has two password fields, each toggle needs a different name for screen readers.
> - **Why it helps:** *Standard:* NIST says sites SHOULD offer it. WCAG 2.2's note on accessible authentication says it reduces mental load ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html)). *Documented:* the GOV.UK team decided a confirm field is not helpful when show/hide exists, but is still asking for evidence ([GOV.UK](https://design-system.service.gov.uk/components/password-input/)). web.dev says doubling fields adds work and increases abandonment, without giving a figure.
> - **When it fails:** shared rooms and projected screens, so hidden must stay the default. Apple still asks for confirmation, so this is not universal.
> - **For VITAL:** Log in, Register, Reset. Add a "Show" text button at the right of each password field, at least 44 px tall. Remove Confirm from Register and from Reset once Show exists. Recovery from a typo is the reset flow, so do finding 12 as well. **Direction:** both. **Effort:** small.

> **4. The password rule stays on screen, and asks for length, not symbols**
> - **Where seen:** documented by NIST and OWASP. Not visible on Stripe's empty create form, so big companies are not uniformly good at this.
> - **How it looks:** one line of 13 to 14 px text between label and field, in normal text color, always visible.
> - **How it works:** the line is tied to the field with `aria-describedby`, so a screen reader speaks it. If the password is refused, the message says why.
> - **Why it helps:** *Standard:* NIST SP 800-63B-4 (final, July 2025): at least 15 characters when the password is the only factor (8 if there is a second factor), no required mixtures of character types, no scheduled changes, check against a list of common passwords, and give the reason for a rejection. Allowing at least 64 characters is a SHOULD ([NIST](https://pages.nist.gov/800-63-4/sp800-63b/authenticators)). OWASP also treats under 15 as weak without a second factor ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)). *Opinion with user testing cited:* NN/g says hints inside fields vanish when needed, strain memory and can be mistaken for answers ([NN/g, 2014, reviewed 2018](https://www.nngroup.com/articles/form-design-placeholders/); no sample size given).
> - **When it fails:** longer minimums add effort for people who do not use a password manager. Sources disagree on length: Baymard suggests about 8 and GOV.UK at least 8, both with ease of use in mind.
> - **For VITAL:** Register. Move "At least 12 characters" out of the placeholder and reuse the good sentence already on the Reset page (a short phrase of three or four words). Also remove `maxlength="72"` from the Register field: GOV.UK advises against it because a pasted password is cut off with no warning, and the code already has a clear "at most 72" message. **Decision for the owner:** 12 is below NIST's 15 for password-only sign-in. NIST binds federal systems; for a prototype it is good practice, not a rule (my reading). Raise it to 15 or record why 12 stands. VITAL's lack of character-mix rules is already right. **Direction:** both. **Effort:** small.

> **5. Sign-in on one page, with "Forgot password?" beside the password**
> - **Where seen:** one page: GitHub, Stripe, Login.gov, LinkedIn. Email first, password on the next page: Google, Microsoft, Airbnb, Notion (all observed).
> - **How it looks:** GitHub and Stripe put "Forgot password?" on the same line as the Password label, right-aligned, 14 px. Login.gov puts it below the button.
> - **How it works:** on GitHub the link looks as if it comes before the field, but in the HTML it comes after it, so Tab goes from username straight to password. OWASP asks for exactly that single Tab.
> - **Why it helps:** *Inference:* email-first suits companies that must send people to different places (company sign-in, passkey, phone code). GitHub's button even carries an alternate label for company sign-in. *Tested:* forgetting is common and costly. In Baymard's shopping tests an average of 18.75% of people signing in to existing accounts gave up over reset-email problems ([Baymard, 2022](https://baymard.com/blog/password-requirements-and-password-reset)).
> - **When it fails:** email-first adds a page load and can make password managers work twice. I found no published head-to-head test.
> - **For VITAL:** Log in. Keep one page. Move "Forgot password?" from under the button to the Password label line, placed after the field in the HTML. Today it opens a second email box beneath the sign-in form, so two email fields and two black buttons show at once; replace the form with the reset request, as Login.gov does on [its own page](https://secure.login.gov/users/password/new). **Direction:** both. **Effort:** small.

> **6. Messages that help without revealing who has an account**
> - **Where seen:** documented by OWASP and GOV.UK.
> - **How it looks:** one plain sentence that names both possibilities.
> - **How it works:** the same words for wrong email, wrong password, locked or missing account. Reset always gives the same answer. The password box is cleared, the email is kept. OWASP adds that response time and status code can leak the answer too.
> - **Why it helps:** *Documented:* it stops strangers testing which emails are registered ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [GOV.UK passwords](https://design-system.service.gov.uk/patterns/passwords/)). OWASP admits generic wording costs some ease of use.
> - **When it fails:** people who used a different email get no clue. A nearby reset link is the remedy.
> - **For VITAL:** **Already right, leave alone.** Sign-in, sign-up and reset wording in `authmsg.js` all follow this. Two small additions: clear the password after a failed try, and add to the reset message that the link lasts 15 minutes (the configured limit is 900 seconds). **Direction:** both. **Effort:** small.

> **7. Say what is wrong at the top and again at the field**
> - **Where seen:** GOV.UK error summary (observed [example](https://design-system.service.gov.uk/components/error-summary/default/) and [documented](https://design-system.service.gov.uk/components/error-summary/)).
> - **How it looks:** a box with a thick red border, a 24 px bold heading, then each problem as a red bold 19 px link. The same sentence sits above the matching field.
> - **How it works:** appears on submit even for one error. Keyboard focus moves to the box, each line jumps to its field, the page title gains "Error:" at the front, and everything typed is kept.
> - **Why it helps:** *Documented* from long use on UK government services. The page itself lists no study data.
> - **When it fails:** heavy for a two-field sign-in, where one message is enough.
> - **For VITAL:** Register. Today any gap gives one line, "All fields are required.", with no hint which one, and problems appear one at a time. Check every field together, list each miss as a link ("Choose your rank", "Enter your unit"), repeat it under the field with `aria-invalid` and `aria-describedby`, and move focus to the list. The current box is scrolled into view but not announced: it has no alert role and takes no focus. Log in needs only that announcement fix. Use VITAL's own soft red panel, not GOV.UK's look. **Direction:** both. **Effort:** medium.

> **8. Check late, forgive early**
> - **Where seen:** Baymard (tested) and GOV.UK (documented) **disagree**.
> - **How it looks:** a short message under the field, plus a small check mark when a tricky field is right.
> - **How it works:** Baymard: check when the person leaves the field, remove the error on the keystroke that fixes it, show a check for good entries ([Baymard, 2024](https://baymard.com/blog/inline-form-validation)). GOV.UK: do not check on leaving a field, only on submit, unless your own research shows a need ([GOV.UK validation](https://design-system.service.gov.uk/patterns/validation/)).
> - **Why it helps:** *Tested:* Baymard saw people annoyed by errors that appeared before they had finished typing, and found 31% of shopping sites have no live checking. The gap between the two sources is mostly setting: Baymard studies long checkouts, GOV.UK asks about one thing per page and must serve slow typists and assistive tools.
> - **When it fails:** live checks can chatter at screen-reader users and can be wrong while a password manager fills the page.
> - **For VITAL:** Register. Submit does the full check. Only email and password also check on leaving the field, and only if something was typed. Clear an error as soon as it is fixed. Email matters most here: **no confirmation email is sent (per the project's configuration file), so a mistyped address means no reset and no notice, ever.** **Direction:** both. **Effort:** medium, together with finding 7.

> **9. Match the control to the number of choices**
> - **Where seen:** Stripe preselects Country (observed). Login.gov shows four languages as large radio boxes, not a menu (observed). GOV.UK and Baymard document the rules.
> - **How it looks:** radio boxes 230 x 42 px on Login.gov, 8 px apart, each fully clickable.
> - **How it works:** one choice: show it as text. Two to four: radios. Five to ten: a menu is fine. Many: type to filter, or a grouped menu if the value must be exact.
> - **Why it helps:** *Tested:* Baymard finds menus poor with under 5 or over 10 options; 55% opened one just to look and closed it unused ([Baymard, 2018, updated 2025](https://baymard.com/blog/drop-down-usability)). *Documented:* GOV.UK calls the menu a last resort because people try to type in it, cannot close it, or miss that it scrolls ([GOV.UK select](https://design-system.service.gov.uk/components/select/)).
> - **When it fails:** Baymard allows long menus when the value must be structured. Rank fits that. Phones show menus as a full-size native wheel or list, which softens the problem (my knowledge, not tested here).
> - **For VITAL:** Register, Settings. MOS: with only 68W on the list, show "MOS: 68W Combat Medic Specialist" as set text and still store the value; bring the menu back when a second MOS is live. Rank: keep the native menu but group it with headings (Enlisted, Warrant, Officer) through `<optgroup>`. Today warrant officers are listed after colonel. The list has 23 ranks; have someone check it is complete. Unit: free text is right, since no list of units exists to choose from. No filter-as-you-type control is worth building for this. **Direction:** both. **Effort:** small.

> **10. Ask little, and say why at the question**
> - **Where seen:** Stripe asks four things, LinkedIn two, Airbnb and Notion one. Login.gov explains its language question in a sentence under the label. Notion explains why a work email helps, under the field. Apple puts a "?" beside Birthday (all observed).
> - **How it looks:** 13 to 16 px secondary text between the label and the field, one sentence.
> - **How it works:** the reason is read before the answer is given, not in a policy at the bottom.
> - **Why it helps:** *Tested:* on forms that marked only the optional fields, 32% of people hit an error by missing a required one, and a single "all fields are required" line is widely overlooked ([Baymard, 2018, figures updated to 2021](https://baymard.com/blog/required-optional-form-fields)). The same article says short sign-up forms are much less affected.
> - **When it fails:** explaining every field turns a short form into a wall of text.
> - **For VITAL:** Register. Six facts is reasonable because a person must recognize the applicant. Group them under two small headings, "Who you are" and "How you sign in", and put one line under the first: an administrator uses these to approve your account. Every field is required, so say that once at the top **and** name each miss (finding 7). If unit is not needed to approve someone, mark it "(optional)". Keep the privacy paragraph. **Direction:** both. **Effort:** small.

> **11. A waiting page that answers the five questions**
> - **Where seen:** GOV.UK confirmation pages (documented). Microsoft Entra sign-up with approval (documented): the pending and denied messages are separate, and the sample text promises a notice. Google Play shows a named status, "In review", and publishes a time range of up to seven days or longer ([Google](https://support.google.com/googleplay/android-developer/answer/9859751)).
> - **How it looks:** a clear statement of what is done, then a "What happens next" heading. For VITAL: three short rows with the middle one marked current: Request sent (date and time), Administrator review (now), Ready to sign in.
> - **How it works:** GOV.UK requires what happens next **and when**, contact details, and a record of what was sent, and warns that people come back to this page later. Microsoft's sample says "You'll be notified when your request has been approved" ([Microsoft Learn, Feb 2026](https://learn.microsoft.com/en-us/entra/external-id/self-service-sign-up-add-approvals)).
> - **Why it helps:** *Documented* by the three above. *Tested, loosely related:* in five experiments on travel and dating sites, people valued a wait more when they could see the work being done ([Buell and Norton, 2011](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.1110.1376)). Those waits were seconds, not days, so this supports the idea only weakly.
> - **When it fails:** a promised time that is missed, or a progress bar that is not real. Never show a queue number or percentage.
> - **For VITAL:** Waiting for approval. Good already: plain title, the signed-in email, "Check again", a separate denied message. Missing: when the request was sent, how long it usually takes, how the person will hear, who to contact, and any way to fix a mistake. Add a "What you sent" list (name, rank, MOS, unit, email) with an Edit link, the date sent (the server already records it), and a real contact. State a time only if the owner commits to one. "Check back" is weak: send an email on approval. The project already sends reminder emails from a server function, so the pieces exist. After "Check again", show "Still waiting. Checked just now," since today nothing visibly changes. **Direction:** both. **Effort:** small for the page, medium for the email and editing.

> **12. Reset by a typed code, or a page that waits for a click**
> - **Where seen:** GOV.UK allows either a time-limited link or code. Supabase, the sign-in service VITAL uses, documents the failure below.
> - **How it looks:** "Enter the 6-digit code we sent to s…@…", one wide field, a Resend link and a Back link.
> - **How it works:** some mail systems open every link to scan it. That uses up a one-time link before the person clicks, and they see "expired". A typed code, or a landing page with a button, avoids it. The code must be one box that accepts paste and has `autocomplete="one-time-code"`; WCAG 2.2 says split boxes where paste fills only the first one fail.
> - **Why it helps:** *Documented:* Supabase names email link scanning as the most common cause of links that seem expired, and suggests a code if it persists ([Supabase](https://supabase.com/docs/guides/troubleshooting/otp-verification-failures-token-has-expired-or-otp_expired-errors-5ee4d0)). *Tested:* Baymard also saw reset mails arrive late or in spam, one after more than 6 minutes, against VITAL's 15-minute limit.
> - **When it fails:** codes mean switching apps and can be phished. If mail is late, a code expires just like a link.
> - **For VITAL:** Reset. Many users will use a work or military address, where link scanning is likely (not verified for those systems). Send both a code and a link, let the person type the code on the same page, and keep Resend disabled for a visible 60 seconds. Test with a real address of that kind first. If links already work there, this drops down the list. **Direction:** both. **Effort:** medium.

> **13. The button shows it heard you**
> - **Where seen:** GitHub's sign-in button carries the replacement text "Signing in…" in its HTML (observed in markup, not triggered). Stripe's buttons look faded until the form is filled (observed; whether they are truly disabled was not checked).
> - **How it looks:** same size button, new words, no layout jump. A small spinner is optional.
> - **How it works:** live while the form is empty; pressing it reveals what is missing. After a valid press it locks and changes its words. On failure it unlocks, the message appears, and everything typed stays except a sign-in password.
> - **Why it helps:** *Documented with a real case:* the GOV.UK Notify team found people got invitations twice because senders double-clicked; slow connections and hand tremor also cause it ([GOV.UK button](https://design-system.service.gov.uk/components/button/)). GOV.UK advises against disabled buttons for low contrast and confusion. web.dev agrees: do not disable before input, do consider it after the first press. **Stripe's faded button goes against this advice.**
> - **When it fails:** a lock with no time limit strands people on weak Wi-Fi. The server must still ignore repeats.
> - **For VITAL:** Log in, Register, Reset. The buttons already lock during the request, which is right. Add changing words ("Signing in…", "Sending request…") in a polite live region, a time limit of about 15 seconds that unlocks with "This is taking too long. Try again." (my suggestion, not sourced), and the early "no connection" notice that only the reset form shows today (Log in and Register report it only after a failed press). **Direction:** both. **Effort:** small.

> **14. Teach in the task, not in a tour**
> - **Where seen:** NN/g research. Login.gov, Stripe and GitHub signed-in first runs could not be viewed.
> - **How it looks:** no overlay. The home page has one clear first step, and help appears next to the thing it explains.
> - **How it works:** the first visit offers one real, short, coached run. Tips appear on first use of each control and can be reopened from Help.
> - **Why it helps:** *Tested:* 70 people, 4 iPhone apps, 2020. Those who read the intro tutorial succeeded 91% of the time, those who skipped it 94% (no significant difference), and readers rated tasks harder, 4.92 against 5.49 out of 7 (significant) ([NN/g](https://www.nngroup.com/articles/mobile-tutorials/)).
> - **When it fails:** the study used swipe-through cards in simple apps, not spotlight tours, and NN/g says results may not hold for complex apps. A 3D simulator is complex. So this supports a shorter tour, not none.
> - **For VITAL:** first run and Home. The tour today has nine stops plus opening and closing cards, and walks through every page. Cut it to about three (your next task; Instruction versus Evaluation; where your results go), then end on "Start your first Instruction run". Keep Skip and the replay in Help. Move the profile step out: Register already collected those facts. Teach camera and kit controls inside the first run. An empty My training page should say what will appear and link to a task. **Direction:** both. **Effort:** medium.

> **15. Settings: instant for choices, Save for typing, friction for deleting**
> - **Where seen:** NN/g guidance (documented). No signed-in settings page could be viewed.
> - **How it looks:** cards by topic, each row with a name, a one-line effect and the control at the right. Destructive actions last, alone.
> - **How it works:** switches and segmented buttons act at once. Typed fields share one named button ("Save profile") and a visible "Saved". Deleting names what will be lost, uses buttons that say what they do, and asks for a typed word.
> - **Why it helps:** *Opinion (expert, no user study cited):* switches should act immediately and not be mixed with fields that need a button ([NN/g, 2018](https://www.nngroup.com/articles/toggle-switch-guidelines/)). Reserve confirmations for serious, irreversible actions, prefer undo elsewhere, label buttons by outcome ([NN/g, 2018, reviewed Aug 2026](https://www.nngroup.com/articles/confirmation-dialog/)).
> - **When it fails:** confirming everything trains people to click through.
> - **For VITAL:** Settings. **Mostly right already, leave alone:** grouped cards, instant segmented controls, a separate "Save profile", delete behind a typed word with an export offered. Two small fixes: a brief "Saved" beside instant choices, and "Undo" rather than a question for any small removal (I did not check which ones ask today). **Direction:** both. **Effort:** small.

---

## Considered and not recommended now

- **Passkeys.** Strong numbers: 93% success against 78% for passwords and older multi-factor, in the FIDO Alliance's October 2026 index ([Biometric Update](https://www.biometricupdate.com/202610/passkeys-move-from-availability-to-everyday-use-fido-index-finds)). The Alliance promotes passkeys, the sample is 15 consumer companies, and the groups may not be alike. VITAL's users move between shared and government machines where passkeys may be blocked (not verified). Fix the password form first; correct autofill makes a later move easy.
- **Email-first sign-in**, for the reason in finding 5.
- **"Continue with Google / Apple" buttons.** On most of the commercial pages. They depend on outside services, which VITAL's rules exclude, and would not remove the approval step.
- **Blurred product or art behind the form (Stripe, Notion, Airbnb).** Attractive and usable as a direction B idea, but Stripe's sign-in page pulled at least 11.7 MB. If wanted, use one small still picture.
- **Labels that sit inside the field and shrink (Google, Apple).** NN/g prefers labels outside at all times.
- **Strength meters.** OWASP suggests one; GOV.UK says more research is needed. A clear length rule is enough.

## Two extra checks from the measurements

- **Field outline is faint.** VITAL's field border `#C9C5BB` on white is 1.7 to 1 (calculated from the source colors). WCAG 1.4.11, level AA, asks for 3 to 1 where the outline is what shows the field is there. A visible label may excuse it, so this is a risk, not a certain failure ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)). `#767676` or a warm equivalent passes. The gold focus ring is 3.3 to 1 on white and 3.1 to 1 on the page background, so it passes narrowly.
- **iPhone zoom.** Field text is set to 15 px with no larger size for phones. Developer sources agree that iPhone Safari zooms the page when a field under 16 px gets focus ([Rick Strahl, 2023](https://weblog.west-wind.com/posts/2023/Apr/17/Preventing-iOS-Textbox-Auto-Zooming-and-ViewPort-Sizing)). I found no Apple page stating it. Setting 16 px on phones avoids the jump.

## The five changes I would make first

1. **Turn Log in, Register, Forgot and Reset into real forms** so Enter works and password managers fill and save. Add `autocomplete="name"`. (Finding 2, small)
2. **Password field repair:** rule always visible under the label, Show button added, Confirm removed, the silent 72-character cut-off removed, and a decision on 12 or 15 characters. (Findings 3 and 4, small)
3. **Rebuild the waiting page** around what you sent, when, what happens next, who to contact, and a way to fix a mistake; then send an approval email. (Finding 11, small, then medium)
4. **Name every missing field at once on Register**, at the top as links and again at the field, announced to screen readers, with email and password checked on leaving. (Findings 7 and 8, medium)
5. **Make password reset survive email scanning** with a typed code beside the link, after testing on a real work address. (Finding 12, medium)

Quick wins to bundle with 1 and 2: MOS as plain text while 68W is the only choice, ranks grouped, "Forgot password?" on the password line, "Signing in…" on the button, darker field outlines, 16 px field text on phones.

**Leave alone:** neutral account messages, the honest "Request access" wording, the privacy paragraph, the 420 px column, labels above fields, how Settings saves, and the delete safeguards.

## Where sources disagree

- **Live checking:** Baymard for (on leaving a field), GOV.UK against. See finding 8.
- **Minimum length:** NIST and OWASP 15 without a second factor; GOV.UK at least 8; Baymard about 8.
- **Confirm password:** Apple uses it; Stripe does not; GOV.UK and web.dev advise against.
- **Greyed-out buttons:** Stripe's look faded until filled; GOV.UK and web.dev advise against.
- **Paste:** NIST says SHOULD allow. Some summaries call it a hard requirement, which overstates it.

## What I could not verify

- **Real error, loading and locked states** on any company's site, since nothing was submitted.
- **GitHub's create and reset pages** (403 to automated visits) and **LinkedIn on a phone** (tool may have shown a desktop page).
- **Signed-in first-run screens and settings** at any company. Findings 14 and 15 rest on published guidance only.
- **Setup checklists:** I found no solid evidence for or against and did not search deeply.
- **Any published test of email-first against one-page sign-in.**
- **Whether military or other work email actually uses up VITAL's reset links.** Needs a real test.
- **VITAL's behavior in a browser.** Statements about Enter, screen-reader announcement and iPhone zoom come from reading the code.
- **How long approval really takes.** The page needs a true figure from the owner or none at all.
- **Dates of the web.dev guides.** The pages fetched showed none. The placeholder and tour studies are from 2014 and 2020.
- **Most testing evidence comes from shopping sites.** Baymard's figures show direction, not a forecast for a small training site.
- **Read only as search summaries, not opened in full:** Baymard on multi-column forms, Buell and Norton's paper, Google Play's review help page, and the iPhone zoom post. Check them before quoting.
- **VITAL's live server settings.** The 15-minute reset limit and "no confirmation email" come from files in the project, which may differ from the live service.
- **Not consulted:** USWDS, Shopify Polaris and Atlassian guidance, and passkeys.dev, for lack of room.
