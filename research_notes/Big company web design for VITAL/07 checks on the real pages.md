# 07. Checks made on VITAL's real pages and on key sources (25 December 2026)

These override the other notes where they differ. "Run" means the built page was opened in a browser with made-up records and used.

## Confirmed by running VITAL (local test build; same code is on `origin/master`)

- **Search loses letters. Confirmed, a real bug.** Typing "dental" in the top search box from Home or My training leaves only "d" in the box; the page jumps to Tasks and focus moves to the page heading. Laptop and phone sizes both do it. Typing from the Tasks page works.
- **Enter does nothing on Log in. Confirmed.** Pressing Enter in the password field sends nothing; clicking "Sign in" does. Neither Log in nor Register contains a form element. Enter on Register also sent nothing, but the test click sent nothing either, so treat Register as "no form in the code", not as tested.
- **Home states readiness three times. Confirmed:** the ring ("0% ready"), the sentence ("0 of 5 available ICTs are GO and current") and the first tile ("ICTs GO 0/5").
- **Home has a "Training habits" card. Confirmed visible:** flame and day streak, weekly goal ring, seven badges, and the line "Streaks and badges track your practice habit only. They are not a measure of clinical competence." The decision log keeps the badges. The owner did not reject streaks.
- **Tasks lists 5 finished tasks today**, not 32, and a search box already exists.
- **Waiting page today:** "Your request to use VITAL was received. An administrator reviews every new account before it can be used. Check back after it has been approved." Buttons: Check again, Sign out. No date, no time estimate, no contact.
- **No approval email is sent.** Email was deliberately deferred in the project's setup notes, so an approval email needs the owner's decision and an email service. Wording changes do not.
- The Practice lanes page with Trauma and Medical is built but not live.

## Key outside claims checked a second time

| Claim | Result |
|---|---|
| NN/g menu study | Confirmed on the page: 26 June **2016** (not 2015), 179 people, 6 sites. Desktop: hidden 27%, visible 48%, partly visible 50%. Phone: hidden 57%, partly visible 86%. Hidden was at least 39% slower on desktop, 15% on phones |
| VA.gov on filters | Confirmed: filters are for results that are not limited to "a short list of 10-20 items" |
| Feedback study (Van der Kleij 2015) | Confirmed from the abstract: explanations 0.49, correct answer 0.32, right/wrong only 0.05 |
| Coaching study (Tetzlaff 2025) | 60 studies, about 5,900 people, and "helps beginners more than it holds back experts" confirmed. The exact figures 0.505 and -0.428 were **not** re-confirmed; one researcher read them in the abstract |
| NIST SP 800-63B-4 | Confirmed in the final text: 15 characters minimum when the password is the only factor; password managers must be allowed; paste should be allowed |
| Section 508 | Confirmed: the binding version is still WCAG **2.0** A and AA. No final rule moving to 2.1 or 2.2 was found |

## Cautions for the report

- Load times measured around 22:03 to 22:07 may read slow because an extra browser was running by mistake.
- Sizes and counts "at 32 tasks" are estimates, since only 5 tasks exist today.
- No look or change has been tested with medics.
