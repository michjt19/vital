// audio.js — every sound of the trauma lane, made in the browser (no sound files). Starts at Begin, stops when the lane closes,
// silent while the run is paused and when sound is off. Sound only repeats what the screen also shows in words, so nobody
// needs to hear it to do the lane.
export function createSound({ on = true } = {}) {
  let ac = null, out = null, noise = null, enabled = on, live = false, next = 0, drone = null, wind = null, lungs = null, his = null, inside = 0;
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to || out); return g; };
  const F = (type, f, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
  function start() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = 0; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; out.connect(lim); lim.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); { const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
    wind = { g: G(0.045), f: F('bandpass', 380, 0.8) }; chain(loop(), wind.f, wind.g);
    drone = { g: G(0), f: F('lowpass', 900), a: ac.createOscillator(), b: ac.createOscillator() }; drone.a.type = drone.b.type = 'sawtooth'; drone.a.frequency.value = 183; drone.b.frequency.value = 188.5; drone.f.connect(drone.g); drone.a.connect(drone.f); drone.b.connect(drone.f); drone.a.start(); drone.b.start();
    lungs = { g: G(0), f: F('bandpass', 420, 0.9) }; chain(loop(), lungs.f, lungs.g); // through the stethoscope
    his = { g: G(0), f: F('bandpass', 1500, 0.8) }; chain(loop(), his.f, his.g);     // his breathing, heard beside him
  }
  const loop = () => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.start(0, Math.random() * 2.5); return s; };
  // One short sound made of noise: shape = [[seconds from now, level], …].
  function puff(shape, filters, at = 0) { if (!ready()) return; const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = noise; g.gain.setValueAtTime(0, t); shape.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t + dt)); chain(s, ...filters, g, out); s.start(t, Math.random() * 2, shape.at(-1)[0] + 0.05); }
  function thump(f0, f1, sec, v, at = 0) { if (!ready()) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + sec); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + sec); o.connect(g); g.connect(out); o.start(t); o.stop(t + sec + 0.02); }
  const ready = () => !!ac && live && enabled;
  const level = () => { if (ac) out.gain.setTargetAtTime(live && enabled ? 0.9 : 0, ac.currentTime, 0.08); };
  const S = {
    shot(near = 1, at = 0) { puff([[0.002, 0.78 * near], [0.03, 0.35 * near], [0.16, 0.06 * near], [0.5, 0]], [F('lowpass', near > 0.6 ? 5200 : near > 0.2 ? 2600 : 900)], at); thump(150, 42, 0.16, 0.55 * near, at); puff([[0.05, 0], [0.12, 0.10 * near], [0.9, 0]], [F('lowpass', 700)], at + 0.05); },
    burst(n = 3, near = 1) { for (let i = 0; i < n; i++) S.shot(near, i * 0.105 + Math.random() * 0.012); },
    shell() { const v = 0.10 + Math.random() * 0.16; puff([[0.03, v], [0.25, v * 0.6], [1.9, 0]], [F('lowpass', 95 + Math.random() * 60)]); thump(58, 26, 0.9, v); puff([[0.02, v * 0.9], [0.18, v * 0.5], [1.3, 0]], [F('lowpass', 420), F('highpass', 160)]); }, // the last part is what a laptop or phone speaker can play
    near() { puff([[0.012, 0.62], [0.10, 0.42], [0.55, 0.13], [2.6, 0]], [F('lowpass', 240)]); thump(74, 24, 1.1, 0.75); puff([[0.02, 0.26], [0.25, 0.12], [1.5, 0]], [F('lowpass', 900), F('highpass', 170)]); puff(Array.from({ length: 22 }, (_, i) => [0.35 + i * 0.06, i % 3 ? 0.012 : 0.05]).concat([[1.8, 0]]), [F('bandpass', 2300, 0.7)]); }, // one lands close: the last part is dirt trickling off the roof
    strap: () => puff(Array.from({ length: 16 }, (_, i) => [0.015 + i * 0.022, i % 2 ? 0.05 : 0.22]).concat([[0.42, 0]]), [F('bandpass', 2600, 0.6)]), // hook and loop
    cloth: (v = 0.10) => puff([[0.04, v], [0.16, v * 0.5], [0.30, 0]], [F('bandpass', 1700, 0.5)]),
    snip: () => { puff([[0.004, 0.20], [0.03, 0]], [F('highpass', 3200)]); puff([[0.02, 0.10], [0.07, 0]], [F('bandpass', 2100)], 0.05); },
    peel: () => puff([[0.02, 0.14], [0.10, 0.20], [0.22, 0.10], [0.30, 0]], [F('highpass', 2400)]),
    click: () => puff([[0.002, 0.16], [0.02, 0]], [F('bandpass', 3400, 2)]),
    drag: () => { puff([[0.10, 0.20], [0.35, 0.16], [0.75, 0]], [F('lowpass', 520)]); puff([[0.08, 0.05], [0.6, 0]], [F('bandpass', 1200)]); },
    hiss: (sec = 2.4) => puff([[0.05, 0.12], [sec * 0.4, 0.085], [sec, 0]], [F('highpass', 3600)]),
    blanket: () => puff(Array.from({ length: 9 }, (_, i) => [0.03 + i * 0.06, 0.05 + Math.random() * 0.10]).concat([[0.62, 0]]), [F('highpass', 2600)]),
    beat: (strong) => { const v = strong ? 0.42 : 0.11; thump(62, 40, 0.10, v); thump(330, 210, 0.07, v * 0.34); }, // the second part is for small speakers
    radio: () => { puff([[0.004, 0.10], [0.05, 0.05], [0.11, 0]], [F('bandpass', 1900, 1.4)]); puff([[0.05, 0.022], [1.5, 0.016], [1.7, 0]], [F('bandpass', 1500, 0.9)], 0.10); }, // a radio keyed, and its hiss
    metal: () => { thump(1900, 1500, 0.10, 0.05); thump(2700, 2400, 0.07, 0.03); },
  };
  // Called every frame. breath = his place in the breath (0 to 1; breathing in up to 0.42); rate and effort shape what is heard.
  function frame(t, { breath = 0, rate = 20, effort = 0, near = 0, steth = null } = {}) {
    if (!ready()) return;
    const c = ac.currentTime, into = breath < 0.42, w = Math.sin(Math.PI * (into ? breath / 0.42 : (breath - 0.42) / 0.58));
    wind.f.frequency.setTargetAtTime(360 + 130 * Math.sin(t * 0.31) + 60 * Math.sin(t * 0.93), c, 0.4); wind.g.gain.setTargetAtTime((0.040 + 0.018 * Math.sin(t * 0.23)) * (steth ? 0.25 : 1) * (1 - 0.35 * inside), c, 0.3);
    const over = Math.max(0, Math.sin(t * 0.055 + 0.6)); drone.g.gain.setTargetAtTime(0.020 * over * over * (steth ? 0.2 : 1) * (1 - 0.4 * inside), c, 0.5); drone.a.frequency.setTargetAtTime(176 + 14 * Math.sin(t * 0.21), c, 0.4);
    his.f.frequency.setTargetAtTime(into ? 1700 : 1150, c, 0.05); his.g.gain.setTargetAtTime(near * (0.018 + 0.050 * effort) * w * (into ? 1 : 0.8) * (steth ? 0.1 : 1), c, 0.04);
    lungs.f.frequency.setTargetAtTime(into ? 460 : 320, c, 0.05); lungs.g.gain.setTargetAtTime(steth ? steth.level * w * (into ? 0.85 : 0.5) : 0, c, 0.03);
    if (t > next) { if (next) S.shell(); next = t + 7 + Math.random() * 16; if (Math.random() < 0.35) S.burst(2 + Math.floor(Math.random() * 3), 0.05); }
  }
  return {
    ...S, frame, start() { start(); live = true; ac?.resume?.(); level(); },
    pause(p) { live = !p; level(); }, set(v) { enabled = v; level(); }, get enabled() { return enabled; }, cover(k) { inside = k; },
    close() { live = false; ac?.close?.(); ac = null; next = 0; },
  };
}
