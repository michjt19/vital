// catalog.js — task catalog. `pkg` = id of a registered, playable package.
// Scope (decisions.md D4, 2026-12-14): only SL1 ICTs from the ICTL 68W (08 Apr 2026) that have a package are listed as
// ICTs. Tourniquet and needle decompression are "Additional skills (Non-ICTs)": a separate group, no task numbers.
// Entries carry NO task numbers here; an ICT's number lives in its package (TASK.number, from the ICTL — D5).
// The task catalog page shows the learner's MOS ICTs, then the Additional skills section.
// VITAL currently supports 68W only.
export const MOS = [
  { code: '68W', name: 'Combat Medic Specialist', branch: 'Enlisted · Medical', items: [
    { title: 'Treat a Patient With Dermatological Complaint', pkg: 'derm-0125', region: 'skin' },
    { title: 'Treat a Patient with Gynecological Complaint', pkg: 'gyn-0165', region: 'torso' },
    { title: 'Employ Telemedicine', pkg: 'tele-0167', region: 'hand' },
    { title: 'Treat Dental Emergencies', pkg: 'dental-0168', region: 'head' },
    { title: 'Treat a Patient With Gastrointestinal Complaint', pkg: 'gi-0239', region: 'torso' },
    { title: 'Place an Intraosseous Device', pkg: 'io-0238', region: 'shoulder' },
    { title: 'Treat Massive Hemorrhage', pkg: 'mh-0125', region: 'thigh' },
    { title: 'Treat a Patient With Chest Injury', pkg: 'ci-0037', region: 'chest' },
  ] },
];

// Additional skills (Non-ICTs), D4. Never counted as ICTs: shown in their own clearly labelled section in the catalog,
// records and lanes, and kept out of ICT readiness / sustainment metrics.
export const ADDITIONAL_SKILLS = { code: 'SKILLS', name: 'Additional skills (Non-ICTs)', items: [
  { title: 'Limb Tourniquet (Two-Handed Windlass)', pkg: 'skill-tourniquet', region: 'thigh' },
  { title: 'Needle Chest Decompression', pkg: 'skill-ncd', region: 'chest' },
] };

// Retired 68W catalog entries (D4 removed the planned non-ICT entries). Not offered anywhere in the UI. Kept ONLY so
// validation records saved against them (ids 'cat:<slug>', slug of the title below — do not edit these titles) still
// show their task name, the same way SHELVED_MOS works.
export const RETIRED = [
  { code: '68W', name: 'Retired 68W entries (name lookup only)', items: [
    { title: 'Insert a nasopharyngeal airway', region: 'head' },
    { title: 'Initiate a peripheral intravenous infusion', region: 'forearm' },
    { title: 'Apply a pelvic binder', region: 'pelvis' },
  ] },
];

// Shelved MOS groups: not offered anywhere in the UI. Kept so validation records saved against these tasks
// (ids 'cat:<slug>') still show their task name, and so the groups can be restored later.
export const SHELVED_MOS = [
  { code: 'ALL', name: 'All Soldiers', branch: 'Common tasks · TCCC', items: [
    { title: 'Limb Tourniquet (Two-Handed Windlass)', pkg: 'skill-tourniquet', region: 'thigh' },
    { title: 'Apply a pressure dressing to an extremity', region: 'arm' },
    { title: 'Place a casualty in the recovery position', region: 'torso' },
  ] },
  { code: '68C', name: 'Practical Nursing Specialist', branch: 'Enlisted · Medical', items: [
    { title: 'Administer an intramuscular injection', region: 'shoulder' }, { title: 'Perform a sterile dressing change', region: 'arm' }, { title: 'Insert a urinary catheter', region: 'pelvis' },
  ] },
  { code: '68D', name: 'Operating Room Specialist', branch: 'Enlisted · Medical', items: [
    { title: 'Perform a surgical hand scrub', region: 'hand' }, { title: 'Don sterile gown and gloves (closed)', region: 'torso' }, { title: 'Conduct a sponge, sharps and instrument count', region: 'torso' },
  ] },
  { code: '68K', name: 'Medical Laboratory Specialist', branch: 'Enlisted · Medical', items: [
    { title: 'Perform venipuncture', region: 'forearm' }, { title: 'Prepare and stain a peripheral blood smear', region: 'hand' },
  ] },
  { code: '68Q', name: 'Pharmacy Specialist', branch: 'Enlisted · Medical', items: [
    { title: 'Prepare a sterile intravenous admixture', region: 'hand' }, { title: 'Reconstitute a powdered medication', region: 'hand' },
  ] },
  { code: '68V', name: 'Respiratory Specialist', branch: 'Enlisted · Medical', items: [
    { title: 'Administer a nebulized medication', region: 'head' }, { title: 'Perform bag-valve-mask ventilation', region: 'head' },
  ] },
  { code: '68P', name: 'Radiology Specialist', branch: 'Enlisted · Medical', items: [{ title: 'Position a patient for a PA chest radiograph', region: 'chest' }] },
  { code: '68E', name: 'Dental Specialist', branch: 'Enlisted · Medical', items: [{ title: 'Prepare a dental operatory for treatment', region: 'head' }] },
  { code: '68S', name: 'Preventive Medicine Specialist', branch: 'Enlisted · Medical', items: [{ title: 'Collect a water sample for field testing', region: 'hand' }] },
];

// Live switch: ids of the packages soldiers can see and launch. A package left out stays registered (old records keep
// their names) but is not listed, launched or counted. Empty = every task is pulled while they are rebuilt one at a time.
// The one exception is the test build (VITAL_ALL_TASKS=1, see build.mjs), which writes to dist-test/ and never deploys,
// so the pulled task code stays covered by the browser tests.
// Switched on for soldiers. Sam approved derm-0125 on 2026-12-21 (D25) and the other four on 2026-12-23 (D35).
const LIVE = ['derm-0125', 'gyn-0165', 'tele-0167', 'dental-0168', 'gi-0239'];
export const ACTIVE_PACKAGES = typeof __ALL_TASKS__ !== 'undefined' && __ALL_TASKS__
  ? ['derm-0125', 'gyn-0165', 'tele-0167', 'dental-0168', 'gi-0239', 'io-0238', 'mh-0125', 'ci-0037', 'skill-tourniquet', 'skill-ncd']
  : typeof __PREVIEW__ !== 'undefined' && __PREVIEW__.length ? __PREVIEW__ : LIVE;

// Body regions → normalized hotspot positions on the holographic figure (x lateral, y height 0..1.8 m)
export const REGIONS = {
  head: [0, 1.62, 0.08], chest: [0.08, 1.32, 0.12], torso: [0, 1.15, 0.12], pelvis: [0, 0.95, 0.1], shoulder: [0.2, 1.42, 0.05],
  arm: [0.27, 1.22, 0.02], forearm: [0.33, 0.98, 0.05], hand: [0.36, 0.78, 0.05], thigh: [0.1, 0.68, 0.1],
};
