# Trauma lane 1: how the casualty responds (draft 1)

> **Built. Approved to go live by Sam, 2026-12-27 (D44). Not verified.** Training aid; supplements hands-on training. Prepared 2026-12-24
> (`casualty-physiology-modeler`). It turns sections 1, 2, 6 and 8 of `trauma-lane-01.md` (draft 3) and D38 into rules an engineer can build.
> If this file and that draft ever disagree, the draft wins.

**Labels.** **[SDV]** a value chosen for the story. **[MA]** a timing chosen because no source gives one. Neither is ever shown as doctrine.
**Lane** = from the lane draft. **CI** = reused from our chest task (`081-000-0037.md` section 2.5, `src/ict/ci/model.js`; design values, D21).
**A1, A2...** = added in this file, listed together in "Added here". § numbers are TCCC Guidelines, 01 May 2026.
M8, M15 and M20 are the TCCC-CMC module sheets. All vital signs below are [SDV] and all times are [MA], whichever label follows them.

**Three rules for the whole model**

1. **No randomness.** The same actions at the same times always give the same casualty (CI P-1).
2. **Correct care never makes him worse. Wrong or missing care never makes him better** (TC 8-800 para 2-45c). Tension after good seals is the
   injury, not the medic's mistake (§5b tells the medic to watch for it), and the review says so.
3. **Nothing is shown unless the medic checks it** (D11; TC 8-800 para 2-45b, 2-45c). No label, number, sound or alert announces a change.

---

## 1. States, and what moves him between them

### 1.1 Three clocks

`t` is run time in seconds from Begin (D37). Time with the Simulation Guide open is not counted (D4). A wound is "sealed" only while it has a
**working seal** (section 3.1).

| Clock | Runs when | Stops at | Goes back to zero |
|---|---|---|---|
| **Open** `u` | He is in the dugout (A1), at least one wound is open, he is not being held, and he is not in a tension stage | 360 | When both wounds have been sealed for 60 s without a break, and when a needle works (A7) |
| **Hold** `h` | Exactly one wound is sealed and he is not in a tension stage. While it runs, `u` stands still | 120 | Never. One hold of 120 s in the whole run (A3) |
| **Sealed** `x` | Below 300: only while both wounds are sealed. From 300: all the time, except during a burp pause, while a correct needle is at the hub (A10), and after a needle works | 780 | Never. It stops and carries on (A7) |

"2, 5, 8 and 13 minutes after sealing" in the lane table are `x` = 120, 300, 480 and 780.

### 1.2 The states

| Id | State | Enters when | Leaves when |
|---|---|---|---|
| ARR | Arrival, under fire | Begin | He is set down in the dugout, or the first hands-on care if that comes sooner. This is "start of care" (A1) |
| O0 | Wounds open (also "nothing sealed" and "back wound missed") | Start of care; or a seal is lost before tension | `u` reaches 180, or both wounds are sealed |
| O1 | Wounds open, 3 minutes | `u` = 180 | `u` reaches 360, or both sealed |
| O2 | Wounds open, 6 minutes. He stays here | `u` = 360 | Both sealed |
| HOLD | One wound sealed. Not a row of its own: he keeps the O row he is in | Exactly one wound sealed and `h` below 120 | `h` reaches 120 (then `u` runs again), or both sealed |
| SET | Settling | Second wound sealed, so both are sealed | 60 s later, or a seal is lost, or `x` reaches 300 |
| S | Both sealed | End of SET with `x` below 120 | `x` = 120 |
| E | Early change | `x` = 120 | `x` = 300 |
| T1 | Tension | `x` = 300 | `x` = 480, or a needle works |
| T2 | Worse | `x` = 480 | `x` = 780, or a needle works |
| T3 | Shock. He stays here | `x` = 780 | A needle works |
| R | Relief under way | A correct needle is taken out with the catheter left in (`r` = 0) | `r` = 120 (`r` = 300 after shock) |
| P | After the needle. He stays here | End of R | Handoff. No second tension is scripted (A9) |

**Not states, only flags on a state**

| Flag | Effect |
|---|---|
| Burp pause | `x` stands still for 60 s (section 3.2) |
| Needle failed or wrong site | Nothing changes. `x` keeps running (section 3.4) |
| Back wound missed | HOLD, then the O rows. `x` never reaches 300, so there is no tension |
| Nothing sealed | O0, O1, O2, with no hold |

A tension stage means T1, T2 or T3. He never arrests and never dies in this lane (CI P-6).

### 1.3 The same thing as code

```js
// Between one event and the next, each clock runs (1) or stands still (0).
const sealed  = workingSeals();                       // 0, 1 or 2
const tension = x >= 300 && !relieved;
const holding = sealed === 1 && !tension && h < 120;
if (inDugout) {
  h += holding ? dt : 0;                                                  // max 120
  u += sealed < 2 && !tension && !holding ? dt : 0;                       // max 360
  x += tension ? (burpPaused || goodNeedleAtHub ? 0 : dt)                 // max 780
     : (sealed === 2 && !relieved ? dt : 0);
}
// Which row he is in
relieved      -> R or P                                                   // section 2.4
x >= 300      -> x >= 780 ? T3 : x >= 480 ? T2 : T1
sealed === 2  -> target = x >= 120 ? E : S; SET for the first 60 s
otherwise     -> u >= 360 ? O2 : u >= 180 ? O1 : O0
```

Work it out from the event log each time (`vitalsAt(log, t)`, as in `model.js`), splitting time at each event and each threshold. Do not add up frame
times: the answer must not depend on frame rate.

### 1.4 Compared with the chest task

| Reused | Different here |
|---|---|
| Named rows, a pure function of the event log, findings only after a check, the 60 s burp pause, the 120 s hold, needle relief at 30, 60 and 120 s | Tension starts at 5 minutes, not 2. The E row is new. Two wounds, not one |
| Row values for O0 to O2, S, T1 to T3 and P | Numbers move in straight lines in the tension stages and after the needle, not in steps |
| No relief from any needle fault | More than one needle is allowed. A late seal settles in 60 s, not 120 to 180 s. The second-burp fault (B6) is not copied |

---

## 2. What he is like in each state

### 2.1 Numbers

| Id | Breaths/min | SpO2 % | Pulse, both wrists | Blood pressure | From |
|---|---|---|---|---|---|
| ARR, O0 | 20 | 94 | Strong, 104 | 126/80 | Lane |
| O1 | 24 | 92 | Strong, 110 | 124/80 | Lane; pulse and pressure CI (A2) |
| O2 | 28 | 89 | Strong, 116 | 122/78 | Lane; pulse and pressure CI (A2) |
| S | 18 | 95 | Strong, 100 | 128/78 | Lane |
| E | 20 | 94 | Strong, 104 | 126/80 | Lane |
| T1 at its start | 26 | 91 | Strong, 112 | 122/80 | Lane |
| T2 at its start | 32 | 86 | Strong, 126 | 108/72 | Lane |
| T3 | 36 | 81 | **Weak**, 138 | 78/50 | Lane |
| P | 20 | 94 | Strong, 104 | 124/78 | Lane |

### 2.2 Findings

| Id | Speech | Left breath sounds | Chest movement (depth) | Mental state | Skin under the clothing |
|---|---|---|---|---|---|
| ARR, O0 | Sentences with pauses | Present | 1.0 | Alert, oriented, anxious | Warm, dry, normal colour |
| O1 | Short phrases | Present | 1.0 | Alert, anxious | Same |
| O2 | A few words at a time | Present | 1.0 | Alert, anxious | Same |
| S | Full sentences | Present | 1.0 | Alert, oriented | Same |
| E | Sentences with pauses | Present | 1.0 | Alert, oriented | Same |
| T1 | Short phrases | **Markedly decreased** | 0.85 | Alert, anxious | Same |
| T2 | One or two words | **Absent** | 0.7 | Alert, anxious, answers appropriately | Same |
| T3 | **Confused, slow** | **Absent** | 0.5, shallow | **Confused, slow to answer** | Pale, cool, sweaty |
| P | Full sentences | Present | 1.0 | Alert, oriented | Warm, dry, normal colour |

- **Right breath sounds are present in every state** (CI).
- **Chest movement** is the size of the breath, from CI section 2.5.10. Both sides move together. No left-right difference is shown, and the check
  never uses the word "equal" (A15). NEED SOURCE for a difference.
- **Hands and face are cold and wet from the trench in every state**, so a cold hand is not a shock finding here (A15).
- **Trachea midline, neck veins flat** in every state (lane, 10b). They are not on the TCCC list (§5a(1)).
- **Speech at O1 and O2, mental state, depth and skin** come from CI. Not modelled: blue lips, oxygen, end-tidal CO2.

### 2.3 What he says and does (A16)

He speaks only when the medic speaks to him, and reacts only when spoken to, touched or uncovered. He never calls out that he is getting worse, because the
lane says a medic who never rechecks never sees any of it. The words are ours.

| Id | Says | Does |
|---|---|---|
| ARR | "I can't get my breath..." (lane, 9b), loud | Crawls a few feet, then cannot go on |
| O0 | "I can't get my breath... It's my side." | Holds his left side, wants to sit up |
| O1 | "Hard... to breathe." | Leans forward |
| O2 | "Can't... get air." | Grips the medic's sleeve |
| S | "That's better. My side still hurts." | Settles, helps when asked |
| E | "Still here... It still hurts." | Helps, a little slower |
| T1 | "Getting... harder." | Restless |
| T2 | "Can't... breathe." | Agitated, tries to sit up |
| T3 | "What...?" after a long pause. Does not answer the question | Head drops, stops helping |
| R, from `r` = 30 | "Easier..." | Stops struggling |
| P | "I can breathe again." | Calm, helps when asked |

### 2.4 Gradual or at once

| Change | Breaths, SpO2, pulse rate, pressure | Speech, breath sounds, pulse strength, mental state, skin, depth |
|---|---|---|
| O0 to O1 to O2 | At once at `u` = 180 and 360 (A2) | At once |
| SET (60 s) | **Straight line** from his values when the second seal went on to the S row (or the E row if `x` is 120 or more) (A4) | Stay as they were, then change at the end of the 60 s (A4) |
| S to E | At once at `x` = 120 (A5) | At once |
| E to T1 | At once at `x` = 300, all together (lane; A5) | At once |
| T1 to T2 | **Straight line** from `x` = 300 to 480 (lane) | At once at 480 |
| T2 to T3 | **Straight line** from `x` = 480 to 780 (lane) | At once at 780 |
| T3 | Flat | Flat |
| Relief | See below | See below |

In code: `value = from + (to - from) * (x - start) / (end - start)`. Keep the full decimal value. Round only what is shown, to the nearest whole number (half rounds up).

**Relief**, with `r` = seconds since the needle came out. "Before" means his values when the needle reached the hub.

| `r` | What happens | From |
|---|---|---|
| 0 | SpO2 starts to climb in a straight line, 3 points a minute, and stops at 94. It may still be climbing after he reaches P | CI rate; straight line A9 |
| 0 to 30 | Everything else stays as before | Lane, CI |
| 30 | **First relief.** Speech is one step easier: T1 to sentences with pauses, T2 to short phrases, T3 to a few words at a time | Lane, CI |
| 30 to 120 | Breaths, pulse rate, pressure and depth move in a **straight line** to the P row | Lane end values; line A9 |
| 60 | Left breath sounds present. If he was in shock, both radial pulses are strong | CI |
| 120 | Breaths 20, pulse 104, full sentences. If he was in shock: clear mind, normal skin (A9) | Lane, CI |
| 120, needle done in T3 | Pressure is 110/70 (CI), then a straight line to 124/78 at `r` = 300 (A9) | CI, lane |

Time to reach 94%: about 1 minute from the start of T1, 2 minutes 40 seconds from the start of T2, 4 minutes 20 seconds from T3. That fits "several
minutes" (§5a(3)(3)). He counts as in shock until `r` = 120, when both his pulse and his mind have recovered (lane).

---

## 3. Interruptions

### 3.1 Seals

| Event | Result |
|---|---|
| Correct seal: skin wiped, wound covered, 2 inches past the edge on every side (M8; 0.25 inch allowance [SIM]), pressed down | Working seal from that moment. First wound: HOLD. Second wound: SET. **The order of the two wounds does not matter** (A3) |
| Skin not wiped | Never a working seal. The edge is seen lifting from 15 s on (CI wet-skin rule; the trench is wet and he is bleeding) (A8) |
| Under 2 inches of margin beyond that allowance, or off the wound | Never a working seal. Bubbles at the edge (CI) |
| Pressed on the in-breath | Works normally. Graded only (CI) |
| **Late seal after he has declined** | SET from O1 or O2, 60 s, then the table from "Both wounds sealed" (lane). The chest task takes 120 to 180 s; the lane's "within 1 minute" wins (A4) |
| **Seal lost before tension** (pulled off, or an edge left up) | `x` stops. He goes at once to the O row for `u`. If he had settled, `u` starts from zero. When sealed again, SET runs and `x` **carries on** from where it stopped (A7) |
| **Seal lost in a tension stage** | Same as a burp. No relief, `x` goes on after the pause, and he stays on the T rows (CI; A7) |
| **Seal lost after relief** | `u` starts from zero, with any hold time left. From `u` = 180 show the worse of the P row and the O row for breaths, SpO2, pulse rate and speech; pressure stays on the P row (A11) |

### 3.2 Burp

A burp is one edge lifted and laid back. Briefly removing the seal and putting it back is the same (M8).

| When | Result |
|---|---|
| Tension stage, first burp of the run | "No rush of air." No relief. `x` stands still for 60 s from the moment the edge is laid down, so every value holds. Then it carries on |
| Tension stage, any later burp, either seal | "No rush of air." No second pause (A6), so burping again and again cannot stand in for the needle |
| Any other time | "No rush of air." Nothing changes and the pause is not used up (CI code) |
| Back wound still open | Nothing changes (lane) |

The seal keeps working after a burp. The review says burping often helps, although this casualty is built not to respond (D38).

### 3.3 A needle that works

All of these: in a tension stage; left side; inside the grading area of either site; 14 or 10 gauge, 3.25 inch, new unit; over the top of the lower
rib; straight in; to the hub; held at least 5 s; needle out, catheter left (§5a(2)(4), §5a(4); D3); and not the site of the last failed needle (A10).
A **failed needle** is one put in at a correct site during a tension stage that gave **no hiss**. Its own site does not work again. Early or off-site needles do not count, and neither does
one that hissed: TCCC counts a hiss as success and sends signs that come back to the same site (§5a(3)(2), §5a(5)(1)), so after a hiss either site works.

| Moment | What happens |
|---|---|
| Hub | Hiss of air. The 3 minute clock stops (lane). His values hold while the needle is at the hub (A10) |
| Needle out | `r` = 0. The 7 minute clock runs again if it was paused (lane) |
| Held over 10 s, site not cleaned, or no burp first | Works the same. Graded only (CI) |
| Catheter pulled out later | 60 s later he is back where he was before the needle, and `x` carries on (CI) |

**Needle during shock** works the same way: pulse at 60 s, mind at 120 s, 90% at 3 minutes. The needle still comes first (§5a(1); lane).

### 3.4 A needle that does not work

| Event | Result |
|---|---|
| Right side, outside both sites, medial to the nipple line, wrong unit, reused unit, wrong rib edge, angled, or not to the hub | No hiss, no change, `x` keeps running (CI) |
| Correct to the hub, then held under 5 s or the catheter pulled out with the needle | Hiss, but no relief (CI code). `x` stood still only while the needle was in (A10). TCCC counts a hiss as success (§5a(3)(2)), so the review explains why the recheck matters (B7). Either site works next |
| **Second needle at the other site**, all correct | Works |
| Second needle at the same site, after one that gave no hiss | No hiss, no relief (§5a(4)(1); CI) |
| Second needle at the same site, after one that hissed | Works (§5a(5)(1)) |
| Needle before tension (S or E) | No hiss, no change, and **tension still comes on time** (A10). Either site works later |
| Needle with the back wound open | No hiss, no change. Noted, not failed, if a finding was in hand (D38; Scoring 5.1) |
| Another needle after relief | No hiss, no change. Nothing has come back, so none is needed (§5a(5)) |

No harm from a wrong needle is shown (CI; NEED SOURCE).

### 3.5 Everything else

| Action | Changes | Deliberately does not change |
|---|---|---|
| **Ketamine or esketamine**, any §11 dose and route | Pain drops from 7 to 3 out of 10, 4 minutes later (A17) | Vital signs, speech, AVPU, any clock. M15 lists a mild rise in pulse and pressure and says changed mental status can hide shock. Neither is modelled, so a ketamine effect cannot be mistaken for tension or shock |
| **Medication pack** | Nothing in the run. Its drugs start at 20 minutes to 4 hours (M15) | Pain, vital signs |
| **TXA, saline lock** | Nothing (CI) | Vital signs, clocks |
| **IV fluids, Hextend** (an error here) | Nothing (CI) | He does not improve, in shock or not |
| **Antibiotic, warming, cover, litter, bandages** | Nothing | Vital signs |
| **Position** (sitting, on his back, recovery) | Only his posture (CI) | Vital signs. A needle works in any position; position is graded separately |
| **Dragging, rolling, sweeping** | Nothing | Vital signs |
| **Bag-valve-mask, if ever added** | Nothing (CI) | Vital signs. NEED SOURCE |

---

## 4. What each check returns

The value comes from the state at the moment the check is **completed**. A check broken off early returns nothing. Every completed check is saved with its
time, what was shown and the true value.

| Check | How long | Returns |
|---|---|---|
| **Count breaths** | 15, 30 or 60 s | Breaths counted, times 4, 2 or 1. See 4.1 |
| **Count pulse** | 15, 30 or 60 s with fingers on the wrist | Beats counted, times 4, 2 or 1 (M20 uses 15 s times 4) |
| **Feel a wrist** | As soon as fingers are on the artery | Strong or weak, for **that wrist only**. Both wrists always match (A14). The cut on the left forearm changes nothing |
| **Listen, one side** | One full breath: 60 / rate seconds (A14) | Present, markedly decreased or absent, for **that side only** |
| **Oximeter** | First number 10 s after it goes on (A12) | SpO2 as in 4.2, only while the medic looks at it. SpO2 only, no pulse number (A12) |
| **AVPU** ("Are you okay?") | His reply | His line from 2.3. **A** in every state except shock. **V** in T3, because he does not answer clearly (M20; A16). **A** again at `r` = 120 |
| **Talking to him for any reason** | His reply | How many words he can manage. In T3, confusion |
| **Look at the chest** | At once | Movement at the true rate and depth. No words, no number |
| **Look at or feel a wound or seal** | At once | Open: sucks air. Working seal: stuck, vents. Failed seal: edge lifting or bubbling |
| **Skin** | At once | The skin column of 2.2 for covered skin; hands and face always cold and wet |
| **Pain score** | His reply | 7, or 3 after ketamine takes effect |
| **Blood pressure** | If a cuff is built. Section 8 of the lane has none (A18) | True value, whole numbers |

### 4.1 Counting

- **One breathing phase drives everything**: chest movement, breath sounds, visible breath in the cold air and the count. It starts at zero at Begin and grows by
  rate / 60 each second. A breath starts each time it passes a whole number.
- **Count** = `floor(phase at end) - floor(phase at start)`. The pulse has its own phase, built the same way. Work both out exactly (each piece is flat or a
  straight line) and add 0.000001 before `floor`.
- So a count of a steady 26 for 15 s gives 6 or 7 breaths (24 or 28), depending on when it starts, and always the same for the same start.
- A 15 s count cannot show 18. It shows 16 or 20, so S and E can look alike on it. 30 s shows 18, then 20.

### 4.2 Oximeter

- **It runs 30 s behind him** (A12): `shown(t) = round(spo2(t - 30))`. NEED SOURCE for a figure. TCCC warns that readings may mislead in shock or marked
  hypothermia (§5c); that is not modelled.
- He drops below 90% about 36 s after tension starts, but the screen first shows 89 at 85 s (`x` = 385). The faster breathing and the quiet left side come first.
- After a needle the number looks stuck for 30 s, then climbs.

### 4.3 What starts the 3 minute needle clock

The clocks are the lane's (section 2) and D38's. This table only says which result counts. All need a tension stage when the check is completed.

| Check | Counts as a sign when |
|---|---|
| Breath count | The **true** rate at the end of the count is over 20 (lane). If the count began before tension, the number counted must also be over 20 (A13) |
| Left side | Markedly decreased or absent |
| Oximeter | The number **shown** is under 90 (A12) |
| Wrist | Weak |
| AVPU, or any reply | Confused (shock) |

Short phrases or one or two words do **not** start the clock: the lane does not list them. See B2.

---

## 5. Three worked runs

All three start the same way. Seconds are in brackets. S1 = front wound sealed, S2 = back wound sealed.

| Time | Event |
|---|---|
| 0:00 | Begin. ARR |
| 0:20 (20) | Step 8b. The 7 and 30 minute clocks start |
| 1:30 (90) | Set down in the dugout. O0: 20, 94%, 104, 126/80 |
| 3:20 (200) | S1. `u` = 110. HOLD |

### Run A: correct care

| Time | Event | He is | The medic gets |
|---|---|---|---|
| 4:20 (260) | S2. `x` = 0 | SET | |
| 5:00 (300) | Oximeter on | 18.7, 94.7% | 94 at 5:10 |
| 5:20 (320) | 30 s count | S: 18, 95%, 100, 128/78 | 9 breaths: **18** |
| 5:55 (355) | Both wrists, 15 s pulse count | S | Strong, 25 beats: 100. At 6:10 the 7 minute clock stops at 5:50 |
| 6:20 (380) | | E: 20, 94%, 104, 126/80 | |
| 8:00 (480) | Recheck: 30 s count, left side, oximeter | E | 10 breaths: **20**. Present. 94 |
| 9:20 (560) | | **T1**: 26, 91%, 112, 122/80 | Nothing, he has not checked |
| 10:00 (600) | 15 s count | 27.3 rising to 27.8 | 7 breaths: **28**. At 10:15 the 3 minute clock starts (limit 13:15) |
| 10:20 (620) | Left side, right side | `x` = 360 | Markedly decreased; present |
| 10:25 (625) | Oximeter | 89.2% | 90 (30 s behind) |
| 10:40 (640) | Burp | 28.7, 88.8%, 118, 116/76, held to 11:40 | No rush of air |
| 10:45 (645) | 15 s count, then oximeter at 11:05 | Same | **28**; 89. Signs persist |
| 11:50 (710) | Needle at the hub | 29, 88.5%, 119, 115/76 | Hiss. 3 minute clock stops at 1:35 |
| 11:57 (717) | Needle out after 7 s. `r` = 0 | R | |
| 12:27 (747) | `r` = 30 | 29, 90.0% | Sentences with pauses |
| 12:57 (777) | `r` = 60 | 26, 91.5%, 114, 118/77 | Left side present; oximeter 90 |
| 13:57 (837) | `r` = 120 | P: 20, 94%, 104, 124/78 | Full sentences |
| 14:10 (850) | 30 s count, then oximeter at 14:45 | P | **20**; 94 |
| To handoff | Rechecks | P | The same |

### Run B: back wound missed, then found late

| Time | Event | He is | The medic gets |
|---|---|---|---|
| 5:20 (320) | Hold ends. 30 s count | O0 | 10 breaths: **20** |
| 6:30 (390) | `u` = 180 | O1: 24, 92%, 110, 124/80 | |
| 7:00 (420) | 15 s count, both sides, oximeter at 7:20 | O1 | **24**; present both sides; 92. **The needle clock does not start** |
| 7:20 (440) | 7 minutes since step 8b | O1 | Back wound still open: 12a fails (D38) |
| 8:00 (480) | Burp | O1 | No rush of air, no change |
| 8:30 (510) | Needle, correct site and technique | O1 | No hiss, no change. Noted |
| 9:30 (570) | `u` = 360 | O2: 28, 89%, 116, 122/78 | |
| 10:10 (610) | 15 s count, oximeter at 10:30 | O2 | **28**; 89 |
| 11:00 (660) | Rolled, S2. `x` = 0 | SET | |
| 11:30 (690) | | 23, 92%, 108, 125/78 | |
| 12:00 (720) | | S: 18, 95%, 100, 128/78 | |
| 13:00 / 16:00 | `x` = 120 / 300 | E / **T1** | Tension still comes. Left unfound: T2 at 19:00, T3 at 24:00 |

### Run C: tension never found

S2 at 4:20 and the first checks as in run A. After that he never counts, listens or looks at the oximeter again.

| Time | `x` | He is (the medic sees none of it) |
|---|---|---|
| 6:20 (380) | 120 | E: 20, 94%, 104, 126/80 |
| 9:20 (560) | 300 | T1: 26, 91%, 112, 122/80, left side markedly decreased, short phrases |
| 10:50 (650) | 390 | 29, 88.5%, 119, 115/76 |
| 12:20 (740) | 480 | T2: 32, 86%, 126, 108/72, left side absent, one or two words |
| 15:00 (900) | 640 | 34.1, 83.3%, 132, 92/60, pulse still strong |
| 17:20 (1040) | 780 | **T3**: 36, 81%, weak 138, 78/50, confused. Shock reached and not found: NO-GO (lane, 12a) |
| 22:00 (1320) | 780 | Handoff, unchanged |

**If he is found in shock instead:** weak wrists at 18:00 start the 3 minute clock. Hub 19:30, out 19:37. 20:07 a few words. 20:37 strong wrists, left side present, 84%, 31, 127, 89/57.
21:37 clear mind, 20, 104, 87%, 110/70. 22:37 90%, 115/73. 23:57 94%. 24:37 124/78. The run is still a NO-GO, because he reached shock.

---

## 6. Tests

Seconds from Begin. In the dugout at 90 unless stated. Numbers are true values; "shown" means what a check returns. **Base** = S1 at 200, S2 at 260.
Compare to 0.01.

| # | Events | Assert |
|---|---|---|
| 1 | None | 90: O0, 20, 94, 104 strong, 126/80. 269: O0. 270: O1, 24, 92, 110, 124/80. 449: O1. 450: O2, 28, 89, 116, 122/78. 1800: O2 |
| 2 | (a) Dugout at 200. (b) Never moved, sweep starts at 200 | Both: 379: O0. 380: O1 |
| 3 | S1 at 200 only | 389: O0. 390: O1. 569: O1. 570: O2. 1800: O2. Left sounds always present. Never a tension stage |
| 4 | S2 at 200 only | Same as test 3 |
| 5 | Base | 290: 19, 94.5, 102, 127/79, speech still "sentences with pauses". 320: S, 18, 95, 100, 128/78, full sentences. 379: S. 380: E. 559: E, 20. 560: T1, 26, 91, 112, 122/80, markedly decreased |
| 6 | Base | 650: 29, 88.5, 119, 115/76. 740: T2, 32, 86, 126, 108/72, absent. 890: 34, 83.5, 132, 93/61, strong. 1040: T3, 36, 81, 138 weak, 78/50, V. 3000: same |
| 7 | Base with S1 and S2 swapped | Same as tests 5 and 6 |
| 8 | S1 and S2 both at 500 | 500: 28, 89. 530: 23, 92, 108, 125/78. 560: S. 620: E. 800: T1 |
| 9 | Base, burp at 640 | 640 to 700: 28.67, 88.78. 710: 29, 88.5. 799: T1. 800: T2. 1100: T3 |
| 10 | Base, burps at 640 and 720 | Same as test 9 (one pause) |
| 11 | (a) Base, burp at 500. (b) Base, burps at 500 and 640 | (a) 560: T1. 740: T2 (no pause). (b) 560: T1. 799: T1. 800: T2 (the 640 burp still pauses) |
| 12 | Base, burp at 640, good needle hub 710, out 717 | 746: short phrases. 747: sentences with pauses, 29, 90. 777: 26, 91.5, 114, 118/76.67, left present. 837: 20, 94, 104, 124/78, full sentences. 3000: same |
| 13 | Base, good needle hub 860, out 867 | 860: 33.6, 84, 130.8, 96/63.2. 987: 20, 90, 104, 124/78. 1067: 94 |
| 14 | Base, good needle hub 1100, out 1107 | 1137: a few words, still confused. 1167: 30.67, 84, 126.67 strong, 88.67/56.67, left present. 1227: 20, 87, 104, 110/70, A. 1287: 90, 114.67/72.67. 1407: 94, 124/78 |
| 15 | Base, needle at 710 with **one** fault each: right side; outside both sites; medial; 18 gauge; reused unit; wrong rib edge; angled; short of the hub | No hiss. 740: T2. 1040: T3 |
| 16 | Base, hub 710, out 714 (4 s) | Hiss, no relief. 743: T1. 744: T2 |
| 17 | (a) Base; needle hub 650, out 653 (3 s); **same** site hub 700, out 707, all correct. (b) Base; needle hub 650 angled; **same** site hub 700, out 707, all correct; other site hub 760, out 767, all correct | (a) The first hisses without relief. The second relieves: 737: sentences with pauses; 827: 20, 104. (b) The second does nothing. The third relieves: 797: short phrases; 887: 20, 104 |
| 18 | Base, good needle hub 400, out 407 | No hiss. 560: T1 as normal. Good needle hub 650, out 657, same site: relief, 777: 20 |
| 19 | S1 at 200, count at 420 to 435 shows 24, good needle hub 510, out 517 | Same as test 3 throughout. Flag: noted, not failed |
| 20 | Base, S2 pulled off at 350, back on at 440 | 350: O0, 20, 94. 460: SET, 19.33, 94.33. 470: SET, 20, 94 (`x` = 120, so it now aims at the E row). 500: E. 649: E. 650: T1 |
| 21 | Test 20, S2 never put back | 589: O0. 590: O1 (60 s of hold were left) |
| 22 | Base, S1 pulled off at 600 and left off | No relief. 660: 27.33. 800: T2 |
| 23 | S1 at 200 not wiped, S2 at 260 correct | S1 seen lifting from 215. 389: O0. 390: O1. Never tension |
| 24 | Base, good needle hub 710, out 717, S1 pulled off at 900 | 1139: P. 1140: 24, 92, 110, 124/78, short phrases |
| 25 | Base, with and without TXA, saline lock, IV fluids, ketamine, medication pack, antibiotic, warming and each position, given at 300, 600 and 1050 | Every vital sign identical at every second. Only the pain score differs: 3 from 240 s after ketamine |
| 26 | Base, breath counts | From 320, 30 s: 18. From 320, 15 s: 20. From 345, 15 s: 16. From 480, 30 s: 20. From 600, 15 s: 28 |
| 27 | Base, breath counts and the needle clock | 502 to 562: shows 20, not a sign. 556 to 571: shows 24, clock starts at 571. 560 to 575: shows 28, clock starts at 575 |
| 28 | S1 at 200; 15 s count from 420; oximeter reads 89 after 600 | Shows 24, then 89. Needle clock never starts |
| 29 | Base, oximeter on at 300 | 309: no number. 310: 94. 350: 95. 589: 94. 590: 91. 644: 90. 645: 89, clock starts if this is the first sign |
| 30 | Base, right side at any time | Present |
| 31 | Base, one wrist felt at 1050 | Weak for that wrist only; nothing recorded for the other. Clock starts |
| 32 | Base, nothing checked from 400 to 1100 | No number, finding, line or sound reaches the medic |
| 33 | Any log, run twice, at 10 and at 60 frames a second | Identical |
| 34 | Base, Simulation Guide open from 400 to 460 on the wall clock | T1 at run time 560 (620 on the wall) |
| 35 | Any log with no working second seal and no working needle | Breaths never fall, SpO2 never rises (rule 2) |
| 36 | Base plus any set of faulty needles, burps, drugs and positions, but no working needle | He follows plain Base exactly, running late by at most 60 s (one burp pause) plus the seconds a correctly placed needle was at the hub. Once tension starts he never improves |

---

## 7. Correct care improves or holds; errors worsen or hold (TC 8-800 para 2-45c)

| Path | Effect | Result |
|---|---|---|
| Both seals, on time or late | Improves within 1 minute | PASS |
| First seal | Holds 2 minutes | PASS |
| Tension after two good seals | He worsens from the injury (§5b). The review must say the seals were right | PASS, as already approved (D38) |
| Burp | Holds 60 s | PASS |
| Good needle, any tension stage | Improves over minutes. The numbers are never better than on arrival | PASS |
| Wrong, early or unneeded needle | No change | PASS |
| Back wound missed, nothing sealed, tension not found | Worsens, then holds | PASS |
| IV fluids, any drug | No change | PASS |

**Is there time?** From the dugout the medic has 3 minutes to get the first seal on. The hold then adds 2 minutes for the back wound, so 5 minutes in all before he
passes 20 breaths. Tension starts 8 minutes before shock, which leaves room for a recheck every few minutes, a burp, a second recheck and the 3 minute needle.

---

## Added here (adopted in D39)

None of these is doctrine. Each is the smallest choice that lets the lane be built.

| # | Added | Why |
|---|---|---|
| A1 | "Start of care" = the moment he is set down in the dugout, or the first sweep, exposing or treatment anywhere else, whichever comes first. Nothing worsens before that. Otherwise a medic who never moves him would never see tension | The lane does not define it. The chest task starts here too. Starting at Begin could push a correct medic past 20 breaths before the first seal |
| A2 | O1 and O2 change at once, not gradually. Pulse, pressure and speech for them come from the chest task | The lane gives only breaths and SpO2. A gradual climb would pass 20 breaths straight away |
| A3 | The 2 minute hold works for either wound and is used once per run | The lane describes only the back wound being missed |
| A4 | Settling is a 60 s straight line, the same after a late seal. Words change at the end of it | The lane says "within 1 minute" |
| A5 | Every row before tension, and the step into tension, changes at once | The lane makes changes gradual only from tension on |
| A6 | One burp pause per run, only in a tension stage. A second burp adds nothing | Otherwise repeated burping holds him forever |
| A7 | What a lost seal does, and that the sealed clock carries on instead of starting over | Not covered. Starting over would let a medic delay tension by lifting a seal |
| A8 | A seal on unwiped skin lifts at 15 s and never counts | The chest task has this rule for wet skin; its built version used dry skin |
| A9 | Straight lines after the needle, pressure after shock (110/70, then 124/78 at 5 minutes), skin back at 2 minutes, no second tension | The lane gives end values only |
| A10 | Values hold while a correct needle is at the hub. The site of the last failed needle (no hiss, section 3.3) does not work again. A needle before tension does not prevent it | Not covered. The chest task text says an early needle cancels tension; its code does not. NEED SOURCE for either |
| A11 | An open wound after relief makes him worse again after 3 minutes | Not covered |
| A12 | Oximeter 30 s behind, first number after 10 s, SpO2 only, judged on the number shown | The lane names no delay. NEED SOURCE |
| A13 | A count begun before tension needs a counted number over 20 to start the clock | Otherwise the clock could start on a count that showed 20 |
| A14 | Both wrists always match. Listening takes one full breath | Not covered |
| A15 | Cold, wet hands in every state. No left-right difference in chest movement | The setting is cold and wet. No source in hand for one-sided movement |
| A16 | His words and behaviour, that he speaks only when spoken to, and V on AVPU in shock | The lane gives speech only as a type |
| A17 | Ketamine: pain 7 to 3 after 4 minutes (M15 onset is 30 seconds to 4 minutes), nothing else | The lane gives only the starting pain |
| A18 | A blood pressure reading only if a cuff is built | The lane has the values but no cuff step |

### Questions about the lane itself (answered in D39 and in draft 3 of the lane)

| # | Issue |
|---|---|
| B1 | **Low pressure with a strong pulse.** The straight line to 78/50 puts him under 100 systolic from 80 s into "Worse" until shock, with strong wrists (92/60 at 15:00 in run C). Built as written. If a cuff is added this could teach the wrong lesson |
| B2 | **A needle on speech alone.** Severe or worsening distress is a TCCC sign (§5a(1)(1)). A medic who hears one-word answers, burps and decompresses without counting or listening would be marked "no sign found". Suggest that speech clears that error without starting the clock |
| B3 | **"Each check is a little faster"** cannot be promised on a 15 s count: 18 and 20 can both show 20 |
| B4 | **"The first number over 20 always comes with something to hear"** is true only once both wounds are sealed. With a wound open he reaches 24 with normal breath sounds |
| B5 | **After a failed needle** the lane does not say whether a new 3 minute clock starts. This model starts none |
| B6 | **Chest task code.** In `model.js` a second burp cancels the first pause, so he jumps ahead by up to 60 s. Fix before that task returns; do not copy it |
| B7 | **A hiss with no relief.** A needle held under 5 s hisses at the hub, because the program cannot yet know the hold will be short. TCCC lists a hiss as a success sign. Only the recheck shows it failed. **Settled in D39:** the hiss stays, either site works next, and the review explains it |

**NEED SOURCE:** how fast tension develops after a seal; how far an oximeter lags; one-sided chest movement; harm from a wrong needle; whether an early catheter prevents tension.
