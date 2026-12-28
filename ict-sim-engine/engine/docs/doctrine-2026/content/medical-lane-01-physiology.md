# Medical lane 1: how the patient responds (draft 2)

> **Approved to go live by Sam, 2026-12-27 (D44). Not verified.** Training aid; supplements hands-on training. Prepared 2026-12-25. It turns `medical-lane-01.md` into rules an
> engineer can build. If the two ever disagree, that draft wins. Every vital sign here is [SDV] and every time is [MA] unless a source is given.

**Three rules for the whole model** (the same as trauma lane 1)

1. **No randomness.** The same actions at the same times always give the same patient.
2. **Correct care never makes him worse. Wrong or missing care never makes him better** (TC 8-800 2-45c).
3. **Nothing is shown unless the medic checks it** (D11). What a person would see or hear across the room (hives, swollen lips, fast breathing, wheeze up close) is shown, never named.

## 1. Before epinephrine

`x` = seconds since Begin. Numbers move in a straight line from one row to the next; words change when the row starts. After the last row he stays there. He never arrests and never dies in this lane.

| Stage | `x` | Breaths | SpO2 | Pulse | Blood pressure | Speech | Breath sounds, both sides | Airway | Skin | Mind |
|---|---|---|---|---|---|---|---|---|---|---|
| R0 | 0 | 24 | 94 | 116 strong | 108/66 | Sentences with pauses | Wheezes breathing out | Lips swollen, voice hoarse | Flushed, warm, dry, hives | Alert |
| R1 | 180 | 28 | 91 | 126 strong | 96/58 | Short phrases | Loud wheezes | Lips and tongue swollen, voice hoarse | Flushed, warm, dry, hives all over | Alert |
| R2 | 480 | 32 | 86 | 136 **weak** | 82/48 | A few words at a time | Loud wheezes, little air moving | Tongue swollen, high-pitched noise breathing in | **Pale, cool, sweaty**, hives | Alert, anxious |
| R3 | 720 | 36 | 80 | 144 weak | 70/40 | One or two words, confused | Very little air moving | As R2 | Pale, cool, sweaty | Answers to voice |

Temperature is 98.8°F throughout. R2 is where shock starts: it is the late mark for the first dose (11f).

## 2. After a correct first dose

A correct dose is an auto-injector pressed into the outer thigh, at the click, and held 3 seconds (Label). `e1` is when it is finished. The reaction clock `x` stops there for good.

| | When | What happens |
|---|---|---|
| Holding | `e1` to `e1` + 60 s | Nothing gets worse |
| Better | to `e1` + 180 s (`e1` + 300 s if it came in R2 or R3) | Moves in a straight line to P1 |
| **P1, better but not well** | after that | He stays here until a second dose |
| Second dose | A correct second dose at or after `e1` + 300 s (`e2`) | From `e2` + 30 s to `e2` + 150 s, moves to P2 |
| P2 | after that | He stays here |

| Stage | Breaths | SpO2 | Pulse | Blood pressure | Speech | Breath sounds | Airway | Skin | Mind |
|---|---|---|---|---|---|---|---|---|---|
| P1 | 22 | 95 | 112 strong | 110/68 | Sentences with pauses | Wheezes breathing out | Lips swollen, voice hoarse | Flushed, warm, dry, hives | Alert |
| P2 | 18 | 97 | 100 strong | 118/74 | Full sentences | Clear, a faint wheeze at the end | Lips less swollen, voice clearer | Warm, dry, hives fading | Alert |

P1 is better than R0 on every number, so an early correct dose never makes him look worse. It still has every reason for a second dose: over 20 breaths, wheezing, swollen lips.
No medic mistake causes it, and the review says so.

- **Words** change to P1's at `e1` + 120 s (`e1` + 200 s if the dose came in R2 or R3) and to P2's at `e2` + 90 s.
- **A second dose given early** counts from `e1` + 300 s: it does not help sooner. The early dose is a timing miss.
- **A dose in the wrong place, or pulled out before 3 seconds,** does nothing [SIM]. The reaction goes on. If it was let go early the medic is told so at once.
- He says his heart is pounding and his hands shake after each dose (Label: common side effects).

## 3. What else changes him

| Action | Change |
|---|---|
| Non-rebreather, 10 L/min or more, on his face | SpO2 +5 over 60 s, never above 99. The reaction goes on without epinephrine |
| The same mask under 10 L/min, or a nasal cannula | SpO2 +1 |
| Flat on his back | Blood pressure +6/+4 over 30 s |
| Sat back up after lying flat | That +6/+4 goes away |
| Told to go, or stood up | He gets dizzy and sits straight back down. Nothing else changes; it is graded |
| IV at a keep-open rate; blanket; cold pack; albuterol | No number changes |
| Diphenhydramine | The itching eases after 120 s. No number changes. It never replaces epinephrine |

**Oximeter.** Shows a number 10 s after it goes on, then follows him.

**Counting** works as in trauma lane 1: over 15, 30 or 60 seconds, the medic counts, then the lane gives the true count. Breaths seen are breaths counted.

**Instruction.** His body waits while the medic reads (as D41). It moves ahead only at two film cuts: five minutes after the first dose, so that he is at P1 when the picture returns, and three minutes after the second, so that he is at P2.

**The run always ends.** If he has not been handed over by 20:00, the on-call provider walks in and takes over [SDV]. The run is scored as it stands.

## 4. Checks an engineer must pass

1. With no treatment he passes R0 to R3 on time and stays at R3.
2. A correct first dose at any second never makes any number worse from then on.
3. Without a second dose P1 never ends.
4. Oxygen alone never stops the reaction. Albuterol, diphenhydramine, fluid and position alone never stop it either.
5. The same list of actions always gives the same numbers.
