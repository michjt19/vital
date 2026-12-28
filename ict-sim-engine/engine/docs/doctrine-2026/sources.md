# Source registry

Every document VITAL content may cite, with the edition in hand and where the local copy is. Owned by
the `doctrine-librarian` role. Local copies are in `sources-local/` (git-ignored; licensed or
all-rights-reserved material is never committed). Plain-text extracts for searching are in
`sources-local/text/`.

Rule: before any content cites a source, check this table. If the edition here is not the current one,
the librarian updates it (search + date checked) before the content proceeds.

| Source | Edition in hand | Currency checked | Distribution / licence | Local folder |
|---|---|---|---|---|
| TCCC Guidelines (CoTCCC/JTS) | 01 May 2026 | 2026-12-14 (Deployed Medicine lists it as current); 2026-12-24 web search found nothing newer, official site not re-checked | CC BY-NC-ND 4.0 | `tccc/` |
| TCCC-CMC Modules 3–24: skill instructions, skill assessment checklists, skill cards (96 PDFs) | As posted on Deployed Medicine; modules republished 2 Sep – 14 Dec 2026. Footer dates vary 2021–2026 per card | 2026-12-14 | CC BY-NC-ND (Deployed Medicine); login required | `tccc-cmc-skill-sheets/` (index: `_index_module_label_pdfid.txt`) |
| TCCC-CPP Module 8 (Respiration): skill instructions, skill assessment checklist, Finger Thoracostomy and Tube Thoracostomy cards | As posted 14 Dec 2026; cards and instructions footer 30 May 2026 | 2026-12-14 | CC BY-NC-ND (Deployed Medicine); login required | `tccc-cpp-skill-sheets/` |
| ICTL 68W SL1–SL4 | 08 Apr 2026 | 2026-12-14 | Distribution unlimited | `army/` |
| ICT task outlines (43) incl. JTS memo Tabs A/B/C | Mar 2026 | 2026-12-14 | Distribution unlimited | `ictl-outlines/`. Medical lane 1 uses 081-000-0003 (step 2e), 081-000-0231, 081-68W-0250 and 081-68W-0283 (steps 3 and 8) (D42) |
| TC 8-800 Combat Medic Training, Certification, and Qualification | 07 Dec 2026 | 2026-12-14 | Distribution unlimited | `army/` |
| DA Form 7741 (Medical) / DA Form 7742 (Trauma) grade sheets | DEC 2021 (still in use, per Sam) | 2026-12-14 | Distribution unlimited | `grade-sheets/` |
| DA Form 7442 Tables tracking sheet | DEC 2026 | 2026-12-14 | Contains PII fields; VITAL never reproduces it | `army/` |
| FY27 68W ICTL training calendar (MEDDAC-AK) | FY27 | — | Unit example | `army/` |
| EpiPen / EpiPen Jr (epinephrine auto-injector) prescribing information and instructions for use | Revised 3/2026 | 2026-12-25 | FDA-approved labeling, public; cited, not reproduced | Not saved in the repo; read online. Used by medical lane 1 (D42): dose, site, twist cap, 3 second hold, 10 second rub, second dose from 5 minutes, places never to inject |
| EpiPen label, older edition | Revised 8/2023 | 2026-12-25 (dailymed.nlm.nih.gov, setid 311af6d9-20c0-4b87-b236-4185bfa49988) | Same | Read online. Only for the "caps differ" warning: the blue cap pulls straight off (`README.md` §6, row 62) |
| Epinephrine auto-injector label, Amneal | As posted on DailyMed | 2026-12-25 (setid e13f05f1-7d21-49bb-b8d5-24bf9301c3d7) | Same | Read online. Only for the "some brands are held longer" warning |
| Whyte AF and others, "Emergency treatment of anaphylaxis: concise clinical guidance" (Resuscitation Council UK) | Clin Med (Lond) 2022;22(4):332-339, doi 10.7861/clinmed.2022-0073 | 2026-12-25 (pmc.ncbi.nlm.nih.gov/articles/PMC9345203) | Journal article; cited, not reproduced | Read online. Supports two points in medical lane 1 (not standing him up; leaning back if he cannot breathe lying down, D43); never overrides an Army source |
| MEDCOM Pam 40-7-21 ADTMC | 13 Nov 2019 | 2026-12-14 (edition cited by outlines) | Public (Sam, 2026-12-21); no distribution statement found in the pamphlet. Pages 102-147 are shown in the app (D28, D29). Pages 132, 189 and 221 (dirty wounds, terbinafine, hydrocortisone) cited by 081-68W-0167. Pages 162-163 (L-2 Dental) are shown in 081-68W-0168 (D31, D33); pages 12-14, 87, 181 and 183 cited by it. Pages 51-64 (C-1 to C-7) are shown in 081-68W-0239 (D32, D33); pages 11-14, 204, 211 and 213 cited by it. Pages 7, 11-14, 65-66 (D-1), 77 (F-1), 136-137 (J-13), 158-159 (K-7), 202, 214 and 216 cited by medical lane 1; none of K-7 or D-1 is shown (D42) | `adtmc/` |
| FDA news release, "FDA Requests Removal of All Ranitidine Products (Zantac) from the Market" | 1 Apr 2020 | 2026-12-23 (fda.gov) | Public, U.S. Government | Not saved; read online. For the note on the C-7 pages in 081-68W-0239 (D32) |
| FDA, "FDA approves reformulated ranitidine following comprehensive safety review" | 24 Nov 2025 | 2026-12-23 (fda.gov; page current as of 25 Nov 2025) | Public, U.S. Government | Not saved; read online. For the same note |
| Combat Medic Specialist Fieldcraft — Fieldcraft II (Part 3 of 3), Ch. 22–30 | 1st ed. (released 31 Jan 2024) | 2026-12-14 | **All rights reserved** — reference only | `fieldcraft/`. P. 91 defines Urgent Surgical (trauma lane 1 line 3, D43) |
| Fieldcraft Part 1 *Limited Primary Care* | 1st ed. (Oct 2023) | not in hand (host unreachable) | All rights reserved | — |
| Fieldcraft Part 2 *Fieldcraft I* (incl. Ch. 20 Shock) | **unpublished** | 2026-12-14 | — | — |
| ATP 4-02.2 Medical Evacuation (9-line) | 12 Jul 2019 (ACTIVE) | 2026-12-14 (armypubs) | Distribution unlimited | `army/` |
| DD Form 1380 TCCC Card | Updated 21 Jul 2025 | 2026-12-14 | Public form | `army/` |
| JTS CPG ID 12 Burn Care | 10 Jun 2025 | 2026-12-14 (JTS index, modified 10 Dec 2026) | Public | `jts-cpg/` |
| JTS CPG ID 91 Prolonged Casualty Care | 21 Dec 2021 | 2026-12-14 | Public. Pages 33, 38, 40, 44 cited by 081-68W-0167; page 39 compared for 081-68W-0168 | `jts-cpg/` |
| JTS CPG ID 70 Nursing Interventions in PCC | 08 Jul 2025 | 2026-12-14 | Public | `jts-cpg/` |
| JTS CPG ID 61 Analgesia & Sedation in PFC | 11 May 2017 | 2026-12-14 | Public | `jts-cpg/` |
| JTS CPG ID 69 CBRN Part 1 / Part 2 | 08 Apr 2026 / 25 Mar 2022 | 2026-12-14 | Public | `jts-cpg/` |
| JTS CPG ID 82 Prehospital Blood Transfusion | 30 Oct 2020 | 2026-12-14 | Public | `jts-cpg/` |
| JTS CPG ID 83 Sepsis Management in Prolonged Field Care | 28 Oct 2020 | 2026-12-22 (JTS site) | Public | `jts-cpg/`. Pages 5, 9, 10, 12, 17 cited by 081-68W-0167. Antibiotics (p. 8) agree with ID 91; fluid timing differs (`README.md` §6, row 45) |
| JTS CPG ID 62 Wound Management in Prolonged Field Care | 24 Jul 2017 | 2026-12-22 (JTS site) | Public | `jts-cpg/`. On file, not yet used |
| JTS CPG Management of Dental Emergencies in Deployed Setting (no ID on the index) | V1, 17 Nov 2026 | 2026-12-22 (JTS site) | Public | `jts-cpg/`. Hosted by JTS but not written by it; written for dentists. Pages 3, 10-12, 19, 55, 64-66, 82-83, 107-108, 147 cited by 081-68W-0168; none is shown in the app |
| FM 4-02.19 Dental Service Support Operations | 31 Jul 2009 | 2026-12-22 (archived copy) | Approved for public release | `army/`. Named in the 081-68W-0168 standards; the TE&O's reference list names ATP 4-02.19 (next row) |
| ATP 4-02.19 Dental Services | 14 Aug 2020 | 2026-12-22 (archived copy of the armypubs file) | Approved for public release; distribution is unlimited | `army/`. For 081-68W-0168. Emergency dental care: paras 1-33, 1-34; who gives it: para 3-10 |
| Older Navy training manuals: Dental Technician, Volume 1 (listed by the site as 14274); Hospital Corpsman 1 & C (10670-C); Hospital Corpsman (14295) | Editions and dates not shown on the pages read; numbers are the site's own, not checked against a Navy list; superseded status unknown | 2026-12-22 (read on a third-party site, medical.tpub.com; the Navy's own copies were not found) | U.S. Navy training manuals; the site adds its own notices, so nothing from it is copied | `navy/`. **Not current Army doctrine.** Only for the temporary filling steps and a few signs in 081-68W-0168, and labelled so in the app (D31 question 1) |
| JTS CPG ID 94 Telemedicine in the Deployed Setting | 19 Sep 2023 | 2026-12-14 | Public; no distribution statement or copyright notice found in the document. Pages 6, 7, 8, 17, 18, 19, 21 are built into the 081-68W-0167 pop-up and may be published (D34); page 12 is cited. DSN number differs between Table 2 and Appendix C (`README.md` §6, row 43) | `jts-cpg/` |
| JTS CPG ID 23 Hypothermia Prevention & Treatment | 07 Jun 2023 | 2026-12-14 (outline calls ID 23 "Environmental Injuries") | Public | `jts-cpg/` |
| JTS CPG ID 59 Freezing / Non-Freezing Cold Injuries | 19 Nov 2026 | 2026-12-14 | Public | `jts-cpg/` |
| JTS CPG ID 81 Snakebite Envenomation | 26 Apr 2026 | 2026-12-14 | Public | `jts-cpg/`. Pages 11, 16 and 26 (severe reaction to antivenom: epinephrine first, repeat every 5 minutes, fluid, unbitten limb) support medical lane 1 (D42); written for antivenom, not stings |
| JTS CPG ID 84 Spider & Scorpion Envenomation | 21 Jul 2026 | 2026-12-14 | Public | `jts-cpg/` |
| JTS CPG ID 95 Altitude Emergencies | 05 Mar 2024 | 2026-12-14 | Public | `jts-cpg/` |
| JTS CPG ID 63 TBI in PFC / ID 30 TBI & Neurosurgery | 06 Dec 2017 / 15 Sep 2023 | 2026-12-14 | Public | `jts-cpg/`. ID 63 pages 4 (neck), 10 and 21 (no NSAIDs) cited by 081-68W-0168 |
| JTS CPG ID 74 (Wartime) Thoracic Injury | 26 Dec 2018 | 2026-12-15 (JTS index) | Public | `jts-cpg/thoracic-2018-dl/` (text: `thoracic.txt`). Role 1 section defers chest care to TCCC; no finger-thoracostomy content |
| JTS CPG ID 39 Airway Management in Trauma | 28 Jan 2026 | 2026-12-15 (JTS index) | Public | `jts-cpg/airway-2026-dl/` (text: `text/airway-cpg-id39-2026-01.txt`). Used by 081-000-0122 |
| WHEC/CHAMP CPG: Prevention, Diagnosis and Management of Exertional Heat Illness (linked from the JTS index) | June 2024 (HPRC page dated 19 Aug 2025) | 2026-12-14 | Public (USUHS/CHAMP) | `jts-cpg/` |
| K9TCCC Guidelines for Veterinary and Medical Personnel (K9C4/JTS) | 01 May 2023 (JTS index lists 2023 as current; no newer edition found) | 2026-12-14 | Public (Allogy) | `k9/` |
| K9TCCC Card DD 3073; DHA-PI 6040.47 Vol 5; K9C4 First Aid Kit annex | Card + PI as posted; annex Apr 2025 | 2026-12-14 | Public | `k9/` |
| JTS CPG index | as of 10 Dec 2026 | 2026-12-14 | Public | `jts-cpg/CPG_Index.pdf` |

## Setting only: news and commentary
Used for the look and circumstances of a scenario. Never support a clinical statement, a step, a dose or a time. Copyrighted: cite only, nothing copied.

| Item | Used in | Read |
|---|---|---|
| War on the Rocks, warontherocks.com/?p=44306 (casualty care and drones in Ukraine) | `content/trauma-lane-01.md` §4 | 2026-12-24 |
| Breaking Defense, "Lessons for combat medicine from the Ukraine conflict", Nov 2025, breakingdefense.com/2025/11/lessons-for-combat-medicine-from-the-ukraine-conflict/ | same | 2026-12-24 |
| CEPA, "Combat Medicine: A New Era in Ukraine", cepa.org/article/combat-medicine-a-new-era-in-ukraine/ | same | 2026-12-24 |
| Kyiv Independent, "Under Russian drone onslaught, Ukraine's critically wounded face slim survival chance", kyivindependent.com/under-russian-drone-onslaught-ukraines-critically-wounded-face-slim-survival-chance | same | 2026-12-24 |

## Not yet in hand
- **TCCC-CMC EZ-IO (Humerus) card.** On Deployed Medicine (CMC Module 10, checked 2026-12-14) the "EZ-IO (Humerus) Intraosseous (IO) Device" link serves a file byte-identical to the FAST1 Sternal card; no humerus card is reachable. Humerus technique currently rests on the CMC Module 10 Skill Instructions (`#TCCC-CMC-09-01 09 FEB 22`) and Skills Assessment Checklist (`#TCCC-CMC-12-01 MAR 2022`), humerus sections. Re-checked 2026-12-14: books.allogy.com root returns 404 and no public CPP Module 10 book URL was found; no copy on JTS/TCCC official sites. **Unofficial mirror copies** found on tccc.org.ua (third party; page says originals are on deployedmedicine.com): CMC `#TCCC-CMC-SC-38 14 MAY 2021` and CPP `#TCCC-CPP-SC-38 14 MAY 2023` (listed there as "CPP Skill Card 34", 23 Jul 2024), saved to `tccc-cpp-skill-sheets/mirror-tccc-org-ua/`, text in `text/cpp/`. They match the CMC instructions/checklist but carry editing artefacts and are not "as currently posted" — **cross-check only, not a D0 row 2 source**. Still to do: report the Deployed Medicine mislink (Sam, signed-in browser).
- ~~**EZ-IO / FAST1 manufacturer Instructions for Use.**~~ **Closed** (D14 0238-5: IFU-only content removed; no IFU is registered or needed for Phase 1). Re-open only if Sam wants needle-length or dwell-time content back.
- **JTS CPGs named in index but not downloaded:** (Thoracic Injury ID 74 downloaded 2026-12-15, see table) Damage Control Resuscitation (12 Jul 2019), Vascular Injury (09 Apr 2025) — candidates for 0125/0037 "IAW JTS CPGs".
- **Cric-Key / Control-Cric skill sheet.** The ICTL 081-000-0122 lists a Cric-Key technique; TCCC 2026 names only bougie-aided and open cric, and no CMC Cric-Key sheet is in hand (pack 0122 C-2).
- **TCCC-CMC Module 11 and Module 13 skills assessment checklists; TCCC Supplement A (Triage).** Not in hand (needed for 0049).
- Individual JTS K9 CPGs (2025–2026 editions on the JTS index) — fetch when 081-000-1653 is built.
- **iTClamp skill card** (TCCC 2026 §3c names the device; no CMC card in hand). Optional for 081-000-0125 (not in its measures).
- **JTS CPG for IO access.** None identified on the JTS index (10 Dec 2026). Needed for 081-000-0238.
- **IO-site rule for a tourniqueted or proximally injured limb.** Not on the 081-000-0238 outline WARNING list or the CMC M10 sheets in hand; D16 0238-7 interim scenario restriction applies until sourced.
- **IO dry-tap interpretation** (what to do when aspiration returns no marrow). Not in the CMC M10 sheets in hand; the app says only "aspirate, then flush".
- **Tibia and sternal IO site rationale** ("why" text). Humerus rationale is in the M10 Skill Instructions 04 note; tibia/sternal have none in hand.
- **NDC anatomic rationale** (why over the top of the lower rib; why not medial to the nipple line). TCCC §5a and the CMC M8 card give the rule only. JTS CPG ID 74 (Wartime) Thoracic Injury (26 Dec 2018) was downloaded 2026-12-15; its Role 1 section defers chest care to TCCC, so it does not close this gap.
- ~~**TC 8-800 text extract**~~ **Done 2026-12-14:** `pdftotext -enc UTF-8 -layout` on the local PDF (`army/ARN48176-TC_8-800-000-WEB-1.pdf`) → `text/tc8-800-2026-12.txt`. Pack locators (1-29, 2-33b, 2-34, 2-44 + Note, 2-44a/b, 2-45b/c, 2-48, 2-49, 2-50, 2-51) verified. 2-50 (retest after debrief) added 2026-12-15.
- **Army doctrine for care in large-scale combat.** ATP 4-02.11, ATP 4-02.13 and FM 4-02 are candidates; none is in hand. Trauma lane 1 rests its setting on news reports only.
