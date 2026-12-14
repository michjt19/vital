// catalog.js — ICT catalog. `pkg` = id of a registered, playable package.
// Planned entries carry NO task numbers until the source publication is in hand (Doctrine SME rule).
// The task catalog page shows only delivered entries (those with a registered `pkg`) for the learner's MOS.
// VITAL currently supports 68W only. Planned 68W entries stay listed so they can be logged on the Records page.
export const MOS = [
  { code: '68W', name: 'Combat Medic Specialist', branch: 'Enlisted · Medical', items: [
    { title: 'Place an intraosseous device', pkg: 'io-0237', region: 'shoulder' },
    { title: 'Apply a limb tourniquet (two-handed windlass, TFC)', pkg: 'tq-tfc', region: 'thigh' },
    { title: 'Perform needle chest decompression', pkg: 'nd-ncd', region: 'chest' },
    { title: 'Insert a nasopharyngeal airway', region: 'head' },
    { title: 'Initiate a peripheral intravenous infusion', region: 'forearm' },
    { title: 'Apply a pelvic binder', region: 'pelvis' },
  ] },
];

// Shelved MOS groups: not offered anywhere in the UI. Kept so validation records saved against these tasks
// (ids 'cat:<slug>') still show their task name, and so the groups can be restored later.
export const SHELVED_MOS = [
  { code: 'ALL', name: 'All Soldiers', branch: 'Common tasks · TCCC', items: [
    { title: 'Apply a limb tourniquet (two-handed windlass, TFC)', pkg: 'tq-tfc', region: 'thigh' },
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

// Body regions → normalized hotspot positions on the holographic figure (x lateral, y height 0..1.8 m)
export const REGIONS = {
  head: [0, 1.62, 0.08], chest: [0.08, 1.32, 0.12], torso: [0, 1.15, 0.12], pelvis: [0, 0.95, 0.1], shoulder: [0.2, 1.42, 0.05],
  arm: [0.27, 1.22, 0.02], forearm: [0.33, 0.98, 0.05], hand: [0.36, 0.78, 0.05], thigh: [0.1, 0.68, 0.1],
};
