// index.js — every action the medic can pick in the trauma lane. Order here is the order in each row on the screen; it is grouped by
// kind, not by the order of care, so the row never gives away what comes next.
import scene from './scene-safety.js';
import bleeding from './bleeding.js';
import chest from './chest.js';
import needle from './needle.js';
import circulation from './circulation.js';
import exam from './exam.js';
import pack from './package.js';

export const ACTIONS = [...scene, ...bleeding, ...chest, ...needle, ...circulation, ...exam, ...pack];
