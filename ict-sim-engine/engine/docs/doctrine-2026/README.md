# Doctrine source digest — 68W ICTL (Apr 2026), TC 8-800 (Dec 2026), grade sheets

Reference for VITAL content and 3D simulation authoring. It is a digest of
public-release (distribution unlimited) Army training products, made to plan
work. **It is not doctrine.** Each piece of content goes through the role
pipeline in `.claude/agents/README.md` and Sam's approval before it ships.
VITAL remains a training aid that supplements hands-on training.

> **Decisions supersede this digest.** Where this file and `decisions.md`
> differ, `decisions.md` is right. Scope is now the **32 SL1 ICTs only** (D4);
> SL2–SL4 material below is kept for reference.

Files in this folder:

| File | What it holds |
|---|---|
| `ictl-68w-2026-04.json` | All 43 ICTs (SL1–SL4): skill level, subject area, training domain, sustainment frequency, conditions, standards, verbatim performance measures, the JTS TCCC-CMC skills each one meets (JTS memo Tab C), and the FY27 calendar date |
| `grade-sheets.json` | Item-by-item structure of DA Form 7741 (Medical Scenario Grade Sheet) and DA Form 7742 (Trauma Scenario Grade Sheet), plus the TC 8-800 Table IV scoring rules |
| `decisions.md` | Every decision (D0 onward, plus addenda), the order of authority, and open items. All roles read it first |
| `sources.md` | Source registry: edition in hand, currency check, licence, local path |
| `README.md` | This digest |
| `ictl:<task number>` | Stored id for a validation-tracker entry on an SL1 ICT that has no 3D package yet (see `src/validation.js`); ICTs with a package use the package id |
| `sources-local/` | Local copies of all source PDFs and text extracts. **Git-ignored**: licensed material is never committed |

The source PDFs are kept out of the repo. They were extracted with
`pdftotext` and `pypdf`, and the grade sheets were read from their XFA form
templates, since a normal PDF text pass sees only "Please wait…".

---

## 1. The sources

| Source | Date | What it is |
|---|---|---|
| ICTL 68W SL1 / SL2 / SL3 / SL4 | Approved and effective 08 Apr 2026 | The task lists: 32 / 3 / 6 / 2 tasks, 43 in total |
| 43 task outlines (`081-…`) | Report dates Mar 2026 | Conditions, standards, performance steps and measures, and evaluation guidance for every ICT |
| JTS memo (Tabs A/B/C), embedded in 9 outlines | Feb 2026 | Tab A: DHA memo. Tab B: TCCC-CMC minimum required skills list (Modules 3–24). Tab C: which Army ICTs meet which TCCC-CMC skills |
| TC 8-800 *Combat Medic Training, Certification, and Qualification* | 07 Dec 2026 (supersedes 15 Dec 2021) | Combat Medic Tables I–XVI, certification and qualification rules, Table IV testing and scoring |
| DA Form 7741 / 7742 grade sheets | DEC 2021 | Table IV medical (DNBI) and trauma (POI TCCC) scenario grade sheets |
| DA Form 7442 *68W Combat Medic Tables Tracking Sheet* | DEC 2026 | Per-Soldier record of Tables I, II, III, IV, VIII, XII and XVI completion |
| FY27 ICTL Sustainment Training Calendar (MEDDAC-AK) | FY27 | Example unit plan: 22 sessions covering all 43 tasks, Oct 2026 – Sep 2027 |

## 2. The ICTL at a glance

- **SL1 (32 tasks, sustained at SL1–4):**
  - Clinical Treatment, 13 tasks: the sick-call tasks run on the ADTMC (MEDCOM Pam 40-7-21) algorithms.
  - General Medical Preparedness: 0005.
  - Patient Evacuation: 0283.
  - Prolonged Care: 1020.
  - Trauma Treatment, 16 tasks.
  - 0049 *Perform TCCC* is the only **quarterly** task. Most trauma tasks are semiannual. Most clinical tasks are annual.
- **SL2:** 0010 controlled-substance inventory, 2001 CLS training, LDR-2014 MASCAL.
- **SL3:** 3001 CLS program, 3003 68W sustainment program, LDR-3002 medical CBRN response plan, LDR-3004 AHS support plan, 3005 coordinate casualty evacuation, 3008 manage a prolonged-care team.
- **SL4:** 4002 allocation of medical supplies, 5001 area support evacuation.
- A Soldier trains and certifies on every ICTL at or below their **duty-position** skill level, not their rank (TC 8-800 1-37a).

### How the tasks are written (it matters for simulation)

- **Trauma outlines are thin wrappers around JTS skill sheets.** Examples:
  - 0125 says "control massive hemorrhage IAW all TCCC CMC Module 06 skill sheets".
  - 0037 says "chest seal / NDC IAW JTS skill sheet".
  - 0049's 15 measures map one-to-one to the CMC modules (03 CUF, 04 CCP, 06 M, 07 A, 08 R, 09–11 C, 12 H, 13/14 head and eye, 21 comms, 15 pain, 16 antibiotics, 17/18 wounds and burns, 19 splinting, 24 evac prep, 23 documentation). Its evaluation uses the **Module 05 Tactical Trauma Assessment** checklist.
  - So the *step-level* truth for a 3D trauma skill is the **JTS TCCC-CMC skill sheet**, not the ICT outline. We do not have the skill sheets yet (see §7).
- **Clinical outlines share one four-step shape:**
  1. Focused assessment with the named ADTMC protocol: GI C1–C7, EENT A1–A5/B1–B2/H1–H4, cardio-respiratory D1–D2, musculoskeletal B1–B11, neuropsych F1–F6, derm J1–J18, gynecological I1–I6.
  2. Treatment.
  3. Disposition and return-to-duty instructions.
  4. Documentation.
  - Each assumes 0250 *Treat a Patient With General Medical Complaint* (primary screen, vitals, OPQRST HPI, SAMPLE PMH, focused exam, ADTMC priority and disposition) was done first.
- **Hard numbers in the outlines** that a simulator can check deterministically:

| Area | Values |
|---|---|
| Burns (0044) | TBSA by Rule of Nines to the nearest 10%, scored within 5%. USAISR Rule of Ten: %TBSA × 10 mL/hr for 40–80 kg, plus 100 mL/hr per 10 kg over 80. Hypothermia enclosure if more than 20% TBSA |
| TBI (0040) | SpO2 above 90%. SBP 100–110 mmHg. Herniation management up to 20 min while en route only |
| Blood (1025) | Vitals before and every 5 min during transfusion. Monitor 20 min after. Collect and transfuse within 36 min (the standard says 30; see §6) |
| Heat (0003) | Stop active cooling at a core temperature of 101–102 °F |
| Expectant (0108) | Titrate to a respiratory rate below 20 when the patient cannot communicate |
| Tox (0248) | Reassess ABC every 5 min. Target SpO2 90–96% for pulmonary agents |
| K9 (1653) | Muzzle first (M3ARCH PAWS). SWAT-T is the only tourniquet. No human blood. Crystalloid bolus 10–20 mL/kg. K9 burn chart: head 14, neck 9, thorax 18, abdomen 14, thoracic limb 9 each, pelvic limb 11 each, tail and pelvis 5 |
| CBRN (0118) | Always MOPP 4. CRESS decision aid: depressed/increased/constricted/increased/diaphoretic → ATNAA/CANA; depressed/decreased/constricted/normal/normal → naloxone |

- **Only 0118 and LDR-3002 are trained in MOPP 4.** Every other task says "should not be trained in MOPP 4".
- Many trauma tasks say **"should be trained under IED threat conditions"**: 0037, 0044, 0049, 0055 and 0127.

## 3. TC 8-800: where VITAL fits

The Combat Medic Tables run crawl → walk → jog → run at four echelons:

| Level | Prerequisite (crawl) | Practice (walk) | Certification (jog) | Qualification (run) |
|---|---|---|---|---|
| Individual | I: Continuing education (blended) | II: Practical exercise (blended) | III: ICT certification (live) | IV: Skills qualification (live, CMSD accredited site) |
| Team / crew | V | VI | VII STX | VIII FTX |
| Squad / section | IX | X | XI | XII |
| Platoon | XIII | XIV | XV | XVI |

- **Table II is VITAL's lane, by name.**
  - Para 2-24 lists, as valid Table II CEH content: "Augmented Reality, Virtual Reality, or Mixed Reality training scenarios and immersive learning experiences", skills stations, MOI-based lanes and tabletop drills.
  - Paras 1-5 and 2-33 say virtual training sets conditions for live training through unlimited repetitions, but "must not detract" from performing the skill to standard.
- **What VITAL must never claim:**
  - Table III certification: a provider or delegate, a live actor or TADSS, and BLS/TCCC.
  - Table IV qualification: external, third-party, at a CMSD-accredited site, valid 24 months.
  - Anything entered in 68W MODS.
  - Copy stays at "practice" and "rehearsal", per CLAUDE.md.
- **Training scars (2-44 note).** Never let the simulation reward a technique that is only an artifact of a training aid. The TC's own example is loosening a tourniquet right after applying it. This is a design rule for every 3D task.
- **Evaluator vitals rule (2-45c).** Correct treatment must not be met with deteriorating vitals, and wrong treatment must not be met with improving vitals. This is a design rule for scenario physiology.
- **Table IV scenario mix (2-33):**
  - E1–E5: DNBI + en route care + POI TCCC.
  - E6–E7: DNBI + aid station.
  - 3P: DNBI + en route + aid station.
  - F2: en route + POI.
  - One scenario in low light (2-34).
  - No verbalization at Table IV: all actions are physically performed.
- **Pass and rating (2-49, 2-51):** 85% minimum. Expert 95–100, Proficient 90–94, Intermediate 85–89. "Qualified" means multiple attempts were needed. A first failure gets one retest on an alternate scenario.
- **Biennial CE requirements (2-4, 2-21, 2-23)** are by license level. For example, 68W Basic needs 20 national-topic hours plus 40 Table II hours.

## 4. The grade sheets (see `grade-sheets.json`)

**DA Form 7742 Trauma (POI TCCC)**
- Phases, in order:
  1. CUF (8a–e): return fire, direct self-aid, security, then a HASTY tourniquet high and tight over the uniform.
  2. TFC primary (9a–j): BSI, responsiveness, blood sweep plus conversion to a DELIBERATE tourniquet, airway, breathing (chest seal, NCD), circulation (convert the tourniquet, bilateral radial pulse check, access decision), junctional wrap, 9-line lines 3/4/5, reassess, allergy and pain.
  3. Detailed exam (10a–g): 20 one-point items; **14 needed**.
  4. TACEVAC (11a–f).
- **Critical criteria (any miss fails):**
  - Life threats treated within 7 min, measured from 8b to the 9f(2) radial pulse check.
  - Bilateral radial pulse check done.
  - H-ABC in order.
  - Tactical leader notified.
  - 14/20 on the exam.
  - Hypothermia prevented.
  - Whole assessment within 30 min.

**DA Form 7741 Medical (DNBI / sick call)**
- Sections: scene size-up (6a–e), primary assessment (7a–i, with AVPU, airway, breathing rate/rhythm/quality plus O2, skin, pulse, bleeding, shock, priority and transport, medical direction), history (8a–m: OPQRST plus SAMPLE), focused exam and vitals (9a–f), reassessment (10a–g).
- 5 min to the transport decision. 15 min total.
- **Critical criteria:** transport within 15 min, BSI, scene safety, O2, ventilation, ABC and shock problems managed, no secondary exam before ABC threats, no dangerous intervention.

The two sheets map closely onto ICTs 0049, 0125, 0037, 0231 and 0283 (trauma) and 0250 plus the ADTMC tasks (medical). That makes them a natural spine for **scenario-mode lanes**: one patient, several chained skills, timed, with critical-criteria auto-fail and a percentage score.

## 5. DA Form 7442 and the FY27 calendar

- **DA Form 7442** tracks Table I, II, III, IV, VIII, XII and XVI dates and verifier initials, two columns (unit and accredited site), site code, and the NCOIC/OIC signature. It contains PII (DODID).
  - VITAL should **not** generate or mimic this form.
  - A plain "Table II practice hours / reps by ICT" export a trainer can use as supporting documentation would fit TC 8-800 2-16 (schedule, roster and subject backup for audits). This needs your call first.
- **The FY27 calendar** pairs related tasks into 22 afternoon sessions (1300–1630):
  - Trauma Oct–Feb, prolonged care and clinical Mar–Jun, then SL2–SL4 leader tasks Jul–Sep.
  - Cohort sizes: 55 (SL1–4), 33 (SL2–4), 19 (SL3–4), 8 (SL4).
  - Each task appears **once**, but 0049 is a quarterly task and most trauma tasks are semiannual, so a sustainment plan built from this calendar under-trains them. VITAL can close that gap between sessions (see §8).

## 6. Discrepancies found and how they were resolved

| # | Where | Issue | Resolution |
|---|---|---|---|
| 1 | DA 7742 item 9f(2) | "Initiate 500 ml Hextend wide open". TCCC 2026 §6e lists blood products only for hemorrhagic shock | **D1, D2**: blood products in TCCC order; crystalloid/Hextend for hemorrhagic shock scored as an error |
| 2 | DA 7742 item 9e(5) | NCD "second ICS MCL, 14 gauge 3.25 inch" only | **D3**: TCCC 2026 §5a — either site, 14 or 10 g |
| 3 | 0037 measures 3–4 | Cites "Administer Blood Products task ID 081-000-3054" | **D5**: ICTL **081-000-1025** |
| 4 | JTS Tab C | Lists finger thoracostomy as 081-000-0110 | **D5**: ICTL **081-000-0120** |
| 5 | LDR-2014 step 8d | Expectant care "IAW task 081-000-2010"; ICTL task is 0108 | Out of scope (SL2, D4); logged only |
| 6 | LDR-3004 measure 5 | "see task 081-68W-3003"; the step says 3005 | Out of scope (SL3, D4); logged only |
| 7 | 1025 | Standard says 30 min; step and measure 5 say 36 min | **D6**: 36 min |
| 8 | 0044 step 8 | IV "if >20%" vs oral "≤30%" read as overlapping | **D7**: not a conflict under TCCC 2026 §15e (IV >20% once access; PO may be considered up to 30%) |
| 9 | 1059 step 3a | Disposition note copied from the EENT task | **D8**: ADTMC F-1…F-6 red flags |
| 10 | 0049 | QT sustainment frequency, but one session in the FY27 calendar | Open — VITAL practice between sessions can close the gap |
| 11 | **VITAL** `src/ict/io` | Labeled `081-68W-0237`; current ICTL task is 081-000-0238 | **D4**: display 081-000-0238, id `io-0238` with record migration |
| 12 | 0044 standards and steps | Cite "CPG 20" for burns; JTS CPG ID 20 is Emergent Resuscitative Thoracotomy. Burn Care is **ID 12** (10 Jun 2025) | **D5**: cite CPG ID 12 |
| 13 | 0044 measure 10 | "Administered antibiotics IAW CPG 20" | **D7**: TCCC 2026 §15g — not for burns alone; required with penetrating/open wounds |
| 14 | 0044 TBSA | Step: nearest 10%; measure: within 5% | **D7**: estimate to nearest 10%, GO within 5% of true TBSA |
| 15 | 0003 standards | Cites "CPG ID 23 (Environmental Injuries)"; current ID 23 is Hypothermia Prevention & Treatment (07 Jun 2023); cold injury is ID 59 (19 Nov 2026) | Use current CPG titles/IDs per `sources.md`; content check pending for 0003 |
| 16 | 0231 | Cites the "Combat Medic Specialist Fieldcraft Book" for shock; the Shock chapter (Ch. 20) is in Part 2, which is unpublished | 0231 runs on TCCC 2026 + CMC Modules 10–11 |
| 17 | Existing `nd` package | Cites TCCC Change 17-02 (2018) and "Task # pending" | **D4**: becomes the "Needle Chest Decompression" Additional Skill; citation updated to TCCC 2026 + CMC Module 8 NDC card |
| 18 | DA 7742 9h vs ATP 4-02.2 | Unit practice requests whole blood on Line 4; ATP 4-02.2 Line 4 codes are A–D only | **D2**: whole blood on Line 4 per unit practice |
| 19 | 0125, 0037 outlines | Supporting references cite "TCCC Guidelines 2024" | D0: TCCC 01 May 2026 |
| 20 | 0125 measure 3 | "Reassessed inventions" (typo) | Display "interventions"; measure otherwise unchanged |
| 21 | CMC M6 windlass and ratchet TFC | Windlass card (SC-08 15 MAY 2025): steps 1–8 under 1 min; ratchet card (SC-09 15 MAY 2025): steps 1–7 (card numbering, through tightening); checklist (16 NOV 20) §1 step 10 / §2 step 9: steps 1–7 within 1 min | **D14** 0125-1: checklist steps 1–7 scored (windlass and ratchet) |
| 22 | CMC M6 XSTAT vs TCCC 2026 §3b | Card/checklist: 3 min pressure (critical); TCCC: pressure optional for XStat | **D14** 0125-2: not critical; coached in the AAR |
| 23 | CMC M6 neck junctional | Card step 14: swathe uninjured-side arm; checklist step 17: injured side | **D14** 0125-3: either side is a GO; report to source owner |
| 24 | 0037 evaluation guidance | Mentions training in MOPP4; conditions say MOPP 4 Never | Conditions govern |
| 25 | TCCC 2026 TACEVAC §16a | Says NDC procedure is in "Section (4a)"; it is TFC §5a | Cite §5a |
| 26 | CMC card IDs | NDC card (M8, 30 MAY 2026) and JETT card (M6, 15 MAY 2025) both `TCCC-CMC-SC-29`; M6 Wound Closure Device (15 MAY 2025) and M15 Analgesic Medications (30 MAY 2026) both `TCCC-CMC-SC-26`; M8 chest seal card footed `TCCC-CPP-SC-28`; M23 checklist CPP-labelled; DD 1380 instruction card (M21, 30 MAY 2026) and M7 Cric (Open Surgical) card page 1 (09 AUG 2023) both `TCCC-CMC-SC-66` (Cric later pages `SC-67 30 MAY 2026`) | Cite by module + card name + date |
| 27 | CMC M10 IO instructions (09 FEB 22), DA 7742 9f(2) | IO after two failed IV attempts | **D2** / TCCC §6c: IO if IV not quickly obtainable |
| 28 | CMC M10 EZ-IO flush | Card/checklist 10 mL; Skill Instructions 5–10 mL | **D14** 0238-3: 10 mL scored |
| 29 | VITAL `src/ict/io` | Coaching "1–2 cm above surgical neck" (IFU, unregistered); CMC says 1 cm; cites unreachable humerus card | **D14** 0238-2/0238-5: cite CMC M10 Skill Instructions + checklist; IFU-only content removed |
| 30 | DA 7742 11d vs TCCC 2026 §12 | Antibiotics only if evacuation delayed >3 h vs all open combat wounds | **D14** 0049-3: TCCC §12a, all open combat wounds and invasive procedures |
| 31 | CMC TTA checklist (30 MAY 26) | Conversion criterion printed "wound could not be closely monitored" | TCCC §6g(2) (can be monitored) |
| 32 | Task numbers | `081-000-0125` and `081-68W-0125` share the last four digits | Always use the full number in ids, copy and records |
| 33 | Tourniquet skill (`src/ict/tq`) | TCCC 2026 §3 / §6g: second limb TQ goes **side-by-side** with the first; CMC Module 6 Two-Handed Windlass TQ (TFC) card, step 9 note: second TQ **above** the original | **D0** (TCCC rank 1): the app shows the TCCC wording only; the card note is logged here for report to the source owner (D15). A second TQ placed distal to the first is NO-GO (D16 0125-6) |
| 34 | ICTL titles | "Neuropsychatric", "Cricothyriodotomy" (typos in the ICTL) | Data keeps ICTL spelling; UI displays "Neuropsychiatric", "Cricothyroidotomy" (D15) |
| 35 | 081-000-0125 C-9: CMC M6 SAM JT (SC-15), CRoC (SC-17), JETT (SC-29) header note | Cards: junctional TQ applied after proper wound packing; TCCC 2026 §3b: apply the junctional TQ without delay once ready (hemostatic dressing + pressure while it is readied) | **D16** 0125-5: TCCC §3b wins (D0); packing first not required; card note logged, not displayed |
| 36 | 081-000-0125 C-4: outline step 2b(5) / standards | Outline and standards include the inguinal combat clamp (CRoC); ICTL Tab C skills list omits it | Not contradictory; CRoC card + checklist exist (D0 row 2). **D14** 0125-4: CRoC is in the wound-type rotation |
| 37 | 081-000-0125 C-8: CMC Module 6 | Module 6 includes a Wound Closure Device card (`SC-26 15 MAY 2025`); it is not in the 081-000-0125 measures, standards or Tab C | Out of the ICT measures (D12); not built unless Sam asks. Card ID collides with M15 (row 26) |
| 38 | 081-000-0049 C-3: DA 7742 10e(4)/10f(4) | Sheet: consider TQ conversion if evacuation delayed >2 h; TCCC 2026 §6g(2): convert as soon as possible when the three criteria are met, effort within 2 h | **D1**: TCCC §6g(2) wording; 0-point item, no scoring impact |
| 39 | 081-000-0049 C-7: CMC M5 TTA checklist (30 MAY 26) | C item "Verbalized the meaning of MARCH PAWS"; TC 8-800 2-44: no verbalization | **D11**: knowledge item is selected/typed in VITAL, never a substitute for performing a skill |
| 40 | 081-68W-0125: MEDCOM Pam 40-7-21 J-6 (pp. 122-123) | Text: antifungal cream twice a day for one week; flowchart: lotion, ointment, powder or spray twice a day for 4-8 weeks | **D26**: the patient is given cream, so one week |
| 41 | 081-68W-0125 step 2c | Recheck every 5 or 15 minutes "per patient presentation"; no source in hand says which presentation gets 5 | **D23**, **D26**, **D27**: 15 minutes is taught for the two stable patients and 5 is noted, not failed; `NEED SOURCE` before any 5-minute patient |
| 42 | 081-68W-0167 steps 2b, 4c vs JTS CPG 94 p. 8 | TE&O: only secure, encrypted systems. CPG: do not delay a consult over an unsecured line; limit what identifies the patient | **D30**: every patient has a working secure line, so following the PACE plan never leads to this; the coaching states the CPG rule |
| 43 | JTS CPG 94 consult line DSN | Table 2 (p. 6) and TE&O 081-68W-0167: 312-429-9089. Appendix C: 314-429-9089 | Not used by VITAL (nothing is dialled); report to source owner |
| 44 | Antibiotics: JTS CPG ID 91 (Dec 2021) pp. 38, 40 vs TCCC 01 May 2026 §12 | CPG 91: moxifloxacin by mouth, ertapenem IV. TCCC: cefadroxil or cephalexin by mouth, ceftriaxone IV/IO/IM; neither older drug is listed | **D30**: 081-68W-0167 keeps moxifloxacin (penicillin allergy) and ertapenem (backup, ceftriaxone asked for first), and the coaching names the difference. Confirmed, **D34** |
| 45 | Fluid for sepsis: JTS CPG ID 91 p. 40 vs JTS CPG ID 83 pp. 9-10, 17 | CPG 91 (2021): 30 mL/kg rapidly. CPG 83 (2020): up to 30 mL/kg within 3 hours (p. 9) or 2-4 hours (p. 10), as a maximum, watching the lungs | **D30**: 081-68W-0167 gives 30 mL/kg fast (the newer guideline) and coaches that it is the most to give without more advice. Confirmed, **D34** |
| 46 | Knocked-out tooth: 081-68W-0168 WARNING vs JTS dental CPG (V1, Nov 2026) p. 107 | TE&O: do not replant in the field; store in milk or saline. CPG, written for dentists: replant | **D31**: never replanted; stored and sent with him |
| 47 | Dental antibiotic: JTS dental CPG p. 66 vs JTS CPG ID 91 p. 39 | Dental CPG: amoxicillin first, Pen-VK if there is none. CPG 91 (2021): Pen-VK or Augmentin | **D31**: amoxicillin |
| 48 | Antibiotic for a broken jaw: JTS CPG ID 91 p. 39 vs JTS dental CPG | CPG 91 lists one for "dental injuries". No advice for a broken jaw found in the dental CPG; near it, p. 8 gives penicillin-type antibiotics for broken tooth-bearing bone, and TCCC gives antibiotics for open combat wounds | **D31**: giving one is noted, never NO-GO; `NEED SOURCE` |
| 49 | Temporary filling: 081-68W-0168 step 4 vs FM 4-02.19 para 1-38 and ATP 4-02.19 para 3-10 | TE&O: the medic, IAW local protocols. FM and ATP: the battalion surgeon or PA | **D31**: the medic, on a simulated local protocol |
| 50 | How fast a broken jaw is evacuated: 081-68W-0168 DANGER vs JTS dental CPG pp. 11-12 | TE&O: constant airway monitoring. CPG: displaced jaw fractures are on the routine list | **D31**: now, with a medic, because he is bleeding and his airway needs watching |
| 51 | Pain medicine doses: MEDCOM Pam 40-7-21 pp. 181, 183 vs JTS dental CPG pp. 64-65 | Pam: ibuprofen 400 mg or acetaminophen 650 mg every 6 hours. CPG: up to 800 mg and 1,000 mg | **D31**: the Pam doses |
| 52 | How soon a lost filling is seen: MEDCOM Pam 40-7-21 L-2 (p. 163) vs 081-68W-0168 | Pam: an issue it does not list goes to a dentist or AEM now. TE&O: "evacuate for definitive care", no speed. An older Navy manual: the next work day | **D31**: a routine dental visit is taught; sending him now is noted, never NO-GO; `NEED SOURCE` |
| 53 | Food handlers with diarrhea: MEDCOM Pam 40-7-21 C-2 text (p. 53) vs chart (p. 54) | Text: no food handling until symptoms have resolved. Chart: resolved for 48 hours | **D32**: 48 hours |
| 54 | Fluid loss from vomiting: MEDCOM Pam 40-7-21 C-1 chart (p. 52) vs p. 14 note 10 and 081-68W-0239 WARNING | Chart: AEM Now. Note 10: an abnormal vital sign is Provider Now. TE&O: notify the provider immediately | **D32**: Provider Now when a vital sign is abnormal |
| 55 | Age that needs a provider for belly pain: MEDCOM Pam 40-7-21 C-3 text (p. 55) vs chart (p. 56) | Text: 50 plus. Chart: 40 plus | **D32**: 40 plus is taught; no patient is near it |
| 56 | BRAT food: MEDCOM Pam 40-7-21 C-1 text (p. 51) vs C-2 text (p. 53) | C-1: bread. C-2: bananas | **D32**: bananas, from the protocol the patient is on |
| 57 | Listening to the belly: 081-68W-0239 Notes vs Fieldcraft II p. 39 | TE&O: absent bowel sounds are a red flag at sick call. Fieldcraft: not worth the time in combat trauma | **D32**: listened to at sick call |
| 58 | Ranitidine: MEDCOM Pam 40-7-21 C-7 (pp. 63-64) and p. 204 vs FDA notices, 1 April 2020 and 24 November 2025 | Pam (2019) lists it. FDA asked for all of it to be taken off the market, then approved a reformulated tablet | **D32**: not offered; a line above the C-7 pages says both |
| 59 | Severe belly pain: MEDCOM Pam 40-7-21 C-2 text (p. 53) vs p. 13 | C-2: 8 or more of 10, or in obvious distress. Page 13: 7 to 10 is severe and goes to the provider | **D32**: 7 or more; no patient is in between |
| 60 | Urgent evacuation time | ATP 4-02.2, the CMC Module 21 DD 1380 card and the Module 23 instructions say within 1 hour; CMC Module 4 says within 2 hours | Logged only. Trauma lane 1 cannot meet either; the medic still reports the true category |
| 61 | Second epinephrine: EpiPen label (FDA, 3/2026) vs MEDCOM Pam 40-7-21 p. 216 | Label: from 5 minutes. Pam: may be repeated in 10 minutes; its extra information says every 5 to 15. JTS CPG 81 p. 11 (antivenom reactions): every 5 minutes | **D42**: 5 minutes or later is right; for Sam to confirm |
| 62 | Taking the cap off an EpiPen: label 3/2026 vs label 8/2023 | 2026: twist. 2023: pull straight off, do not twist | **D42**: the lane shows the 2026 device and says to read yours first |
| 63 | Hives: MEDCOM Pam 40-7-21 J-13 (pp. 136-137) vs K-7 (pp. 158-159) | J-13: diphenhydramine for simple hives. K-7: swollen lips, wheezing or trouble breathing is Provider Now with epinephrine | **D42**: K-7 governs this patient; J-13 is the trap |
| 64 | Shock: 081-000-0231 | Covers blood loss, obstructive and neurogenic shock, not allergic shock | **D42**: 081-000-0003 step 2e and ADTMC K-7 govern |

## 7. What we still don't have

`sources.md` ("Not yet in hand") is the single list of missing sources. Also not
to be obtained:

- **CMSD-approved Table IV scenarios** (Appendices B–G on the 68W CoP). These are controlled testing material. VITAL writes *original* practice scenarios in the sheet format and never copies test scenarios.

## 8. Proposed build order (for discussion)

> Not yet approved. Row 7 is out of scope (SL2–SL4, D4) except 0055 triage,
> which is SL1. Superseded in part by D12 (every ICT standalone first) and D14.

| # | What | Why |
|---|---|---|
| 1 | **Trauma lane mode** on the DA 7742 structure: CUF → TFC → detailed exam → TACEVAC, with the 7- and 30-minute timers, critical-criteria auto-fail, and an 85% pass line with rating bands (**not used in practice lane trauma-01, D39**). Built from the standalone ICT scenarios only (D12, D4 addendum; trauma-01 is its own patient, D38); Additional skills are not used in lanes | The trauma sheet is the Table IV event E1–E5 medics are tested on. The 3D skills already exist |
| 2 | **Hemorrhage set** (0125): windlass and ratchet TQ, conversion, wound packing and pressure bandage, junctional (neck, axilla, inguinal, junctional TQ) | Oct calendar slot; the most JTS skills in one task |
| 3 | **Chest** (0037): chest seal with an exit-wound check, NCD at the current site; then 0120 finger thoracostomy | Oct calendar slot; ND package exists |
| 4 | **Medical lane mode** on the DA 7741 structure, driven by original sick-call cases, with OPQRST/SAMPLE choices and vitals that follow the 2-45c consistency rule | Required DNBI scenario for every skill level |
| 5 | Shock (0231), head (0040), burns (0044, TBSA and Rule of Ten calculator), abdominal (0127), then airway (0122 cric) | Follows the calendar order |
| 6 | Low-light / NVG rendering option for any lane | TC 8-800 2-34 |
| 7 | Leader tasks (MASCAL LDR-2014, CBRN PDS layout LDR-3002) as tabletop or 2D drills. Triage 081-000-0055 is an SL1 ICT, not a leader task: standalone scenario (D12), scored in multi-casualty lanes as a separate pre-treatment block (D16 0049-8) | Table II allows TTX; poor fit for single-patient 3D |
