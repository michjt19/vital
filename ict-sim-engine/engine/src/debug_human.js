import { createRenderer } from './engine/render.js';
import { createCasualty } from './engine/casualty.js';
const R = createRenderer(document.getElementById('gl'));
const c = createCasualty(R, { anchor: { bone: 'calf_r', x: 0, z: 0 } });
R.setPresets({ full: { t: () => [-0.55, 0.1, 0], land: [0.35, 0.55, 2.4], port: [0.35, 0.55, 2.4] }, arm: { t: () => [-0.9, 0.15, 0.1], land: [0.5, 0.8, 1.0], port: [0.5, 0.8, 1] }, leg: { t: () => [0.0, 0.1, 0], land: [0.3, 0.6, 1.0], port: [0.3,0.6,1] }, face: { t: () => [-1.45, 0.15, 0], land: [0.9, 0.5, 0.55], port: [0.9,0.5,0.55] } });
R.setActive(true);
window.dbg = { R, c, view(n){ R.flyTo(n, null, true); }, pose(t){ c.blend('supine','io_target',t,['upperarm_r','lowerarm_r','hand_r']); c.bakeCollider(); } };
R.setFrame((dt)=>c.animate(dt));
R.flyTo('full', null, true);
