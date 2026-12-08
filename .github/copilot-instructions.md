# VITAL — Repository Instructions

VITAL (Virtual Individual Task Assessment & Learning) is a browser-based
simulator for the US Army's Individual Critical Task list, built as a proof of
concept for the Defense Health Agency Innovation Fellowship. Stack: React 18 +
Vite + React Router, Supabase for auth and profile data, plain CSS (tokens +
page-scoped stylesheets). Hosted on GitHub Pages at `/vital/`.

The authoritative design context lives in `.impeccable.md` at the project
root. The section below mirrors it for tools that read from
`.github/copilot-instructions.md`.

## Design Context

### Users

Anyone in the Army performing or supervising Individual Critical Task training
— from a junior soldier practicing on a laptop in the barracks, to a medic
(68W) deliberately studying at a desk, to an NCO or instructor reviewing a
unit's readiness in aggregate.

The interface must work equally well for someone drilling a specific motor
skill and for someone scanning records / sustainment status. Phone and laptop
are both common. Typical session is purposeful but short.

The job to be done:

- Practice an individual critical task to standard and get real feedback.
- Know the soldier's own GO/NO-GO status and when sustainment is due,
  without paperwork or a spreadsheet.
- At the NCO level, see readiness across the people in their charge.

### Brand Personality

**Precise. Calm. Clinical.**

This is modern medical / clinical software — closer to a hospital portal or
an EHR with taste than to a sport-performance app or a defense brochure.
Trustworthy and serious without being gloomy; confident enough that the UI
gets out of the way of the task. Emotionally: steady, deliberate, "the
version of the Army that reads NEJM."

### Aesthetic Direction

- **Theme:** Light. Daylight-clean, not paper-and-ink. The UI should feel like
  a well-engineered medical product consumed in a lit room, not a field manual.
- **Visual tone:** Calm clinical confidence. Generous whitespace but *not*
  broadsheet. Soft surfaces, precise typography, restrained accent color.
- **Hierarchy via scale and weight,** not via decorative chrome.
- **One accent color,** used sparingly for primary actions and live state. All
  other color is semantic (status: GO / NO-GO / due / overdue).

**Positive references** (the right mental model):
- Oscar Health / modern health insurance product UI.
- The quieter parts of Linear and Vercel (type discipline, OKLCH neutrals).
- Modern clinical reference apps (UpToDate reimagined with taste).

**Anti-references — explicitly reject:**
- **Military-brochure clichés:** black + gold, camo, stars, dog tags,
  tracked-out ALL-CAPS "DHA INNOVATION FELLOWSHIP" eyebrows, pill badges that
  say "OPERATIONAL." The prior v1 leaned this way and it was wrong.
- **Editorial / field-manual:** hairline rules everywhere, serif prose body,
  broadsheet multi-column layouts, italic pullquotes. The prior v2 was this
  and was rejected.
- **Toy / playful / cartoon:** illustrated mascots, Duolingo characters,
  bouncy motion, confetti.
- **Generic SaaS dashboard:** identical rounded cards with icon tiles,
  colored left-stripe borders on cards, pill badges above every heading,
  gradient hero text, gradient blobs, glass cards.

### Design Principles

1. **Clinical confidence over decoration.** Hierarchy comes from type scale,
   weight, and generous space — not icons, badges, or cards-with-shadows.
2. **One accent, used rarely.** Primary action, live simulation state, and
   active nav. Semantic colors (GO green, NO-GO red, due amber) are their
   own system and are also used sparingly.
3. **Scale with the user.** Dense enough for an NCO scanning aggregates;
   calm enough for a soldier practicing one task. Avoid both busyness and
   emptiness — favor deliberate rhythm.
4. **Task numbers and GO/NO-GO are first-class content,** not decoration.
   When they appear they are typeset with intent — real data, not chrome.
5. **No chrome masquerading as structure.** If a border, card, pill, or
   icon square isn't earning its place, delete it.
