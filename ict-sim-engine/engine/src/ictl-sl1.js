// ictl-sl1.js — the 32 Skill Level 1 ICTs (number + title + sustainment frequency code) from the ICTL 68W approved
// 08 Apr 2026 (docs/doctrine-2026/ictl-68w-2026-04.json, tasks with skillLevel 1, in that file's order). Bundled so the
// app needs no runtime fetch. Titles are copied exactly as the ICTL prints them (including its spelling). Do not edit by
// hand: tests/validation_unit.mjs asserts this list equals the JSON. Scope: decisions.md D4 (only the 32 SL1 ICTs).
// sustainFreq is the ICTL code (freqLegend: AN annual, SA semiannual, QT quarterly); engine/progress.js maps it to days.
export const ICTL_SL1 = Object.freeze([
  { number: "081-68W-0125", title: "Treat a Patient With Dermatological Complaint", sustainFreq: "AN" },
  { number: "081-68W-0165", title: "Treat a Patient with Gynecological Complaint", sustainFreq: "AN" },
  { number: "081-68W-0167", title: "Employ Telemedicine", sustainFreq: "AN" },
  { number: "081-68W-0168", title: "Treat Dental Emergencies", sustainFreq: "AN" },
  { number: "081-68W-0239", title: "Treat a Patient With Gastrointestinal Complaint", sustainFreq: "SA" },
  { number: "081-68W-0240", title: "Treat a Patient With Eye, Ear, Nose, Throat Complaint", sustainFreq: "SA" },
  { number: "081-68W-0245", title: "Treat a Patient With Cardiorespiratory Complaint", sustainFreq: "SA" },
  { number: "081-68W-0246", title: "Manage a Patient with a Behavioral Health Emergency", sustainFreq: "AN" },
  { number: "081-68W-0248", title: "Treat a Patient With Toxicological Emergency", sustainFreq: "AN" },
  { number: "081-68W-0249", title: "Treat a Patient With Musculoskeletal Complaint", sustainFreq: "SA" },
  { number: "081-68W-0250", title: "Treat a Patient With General Medical Complaint", sustainFreq: "SA" },
  { number: "081-68W-0251", title: "Treat Infectious Diseases", sustainFreq: "AN" },
  { number: "081-68W-1059", title: "Treat a Patient With Neuropsychatric Complaint", sustainFreq: "AN" },
  { number: "081-68W-0005", title: "Conduct Unit Field Sanitation Measures", sustainFreq: "AN" },
  { number: "081-68W-0283", title: "Conduct Patient Transfer", sustainFreq: "SA" },
  { number: "081-000-1020", title: "Perform Prolonged Casualty Care", sustainFreq: "AN" },
  { number: "081-000-0003", title: "Treat a Casualty With Environmental Injury", sustainFreq: "SA" },
  { number: "081-000-0037", title: "Treat a Patient With Chest Injury", sustainFreq: "SA" },
  { number: "081-000-0040", title: "Treat a Patient With Head Injury", sustainFreq: "SA" },
  { number: "081-000-0044", title: "Treat a Patient With Burn Injuries", sustainFreq: "SA" },
  { number: "081-000-0049", title: "Perform Tactical Combat Casualty Care", sustainFreq: "QT" },
  { number: "081-000-0055", title: "Perform Casualty Triage", sustainFreq: "SA" },
  { number: "081-000-0108", title: "Treat an Expectant Patient", sustainFreq: "AN" },
  { number: "081-000-0118", title: "Treat a Casualty With Chemical Biological Radiation Nuclear", sustainFreq: "AN" },
  { number: "081-000-0120", title: "Perform a Simple (Finger) Thoracostomy", sustainFreq: "AN" },
  { number: "081-000-0122", title: "Perform a Surgical Cricothyriodotomy", sustainFreq: "SA" },
  { number: "081-000-0125", title: "Treat Massive Hemorrhage", sustainFreq: "SA" },
  { number: "081-000-0127", title: "Treat an Open Abdominal Wound", sustainFreq: "SA" },
  { number: "081-000-0231", title: "Treat a Patient Suspected Of Shock", sustainFreq: "SA" },
  { number: "081-000-0238", title: "Place an Intraosseous Device", sustainFreq: "SA" },
  { number: "081-000-1025", title: "Administer Blood Products", sustainFreq: "SA" },
  { number: "081-000-1653", title: "Perform K9 Tactical Combat Casualty Care", sustainFreq: "AN" },
].map(Object.freeze));

// ICTL title typos shown corrected in the UI (decisions.md D15; logged in docs/doctrine-2026/README.md §6 row 34). The data
// above keeps the ICTL spelling; every screen that shows an ICTL title goes through ictlTitle(). Word-level replacements.
export const DISPLAY_FIX = Object.freeze({ Neuropsychatric: 'Neuropsychiatric', Cricothyriodotomy: 'Cricothyroidotomy' });
export const ictlTitle = (title) => String(title ?? '').replace(/\b[A-Za-z]+\b/g, (w) => (Object.prototype.hasOwnProperty.call(DISPLAY_FIX, w) ? DISPLAY_FIX[w] : w));
