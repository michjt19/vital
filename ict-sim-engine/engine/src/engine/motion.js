// motion.js — one answer to "should things move by themselves?" for what script moves: the camera, the patient, the examiner's hand, the
// privacy curtain, items settling into place, the target rings of the older tasks, and the lanes. Reduced when Settings, Reduce motion is on, or the device asks for it.
// Display only: what is graded never depends on it. (The page's own CSS animations follow the same two settings in template.html.)
export const reduced = () => document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
