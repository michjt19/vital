// audio.js — every sound of the medical lane, made in the browser (no sound files): a quiet room at night, his breathing and wheeze, and the
// medic's own hands at work. Starts at Begin, stops when the lane closes, silent while the run is paused and when sound is off. Sound only
// repeats what the screen also shows in words, so nobody needs to hear it to do the lane.
export function createSound({ on = true } = {}) {
  let ac = null, out = null, noise = null, enabled = on, live = false, hum = null, air = null, gas = null, lungs = null, his = null, wheeze = null, gasOn = false;
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to || out); return g; };
  const F = (type, f, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
  const loop = () => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.start(0, Math.random() * 2.5); return s; };
  function start() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = 0; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; out.connect(lim); lim.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); { const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
    air = G(0.010); chain(loop(), F('lowpass', 520), air); // the ventilation
    hum = G(0.0035); for (const f of [120, 240.6]) { const o = ac.createOscillator(); o.frequency.value = f; o.connect(hum); o.start(); } // the ceiling light
    gas = G(0); chain(loop(), F('highpass', 3800), gas); // oxygen running
    lungs = { g: G(0), f: F('bandpass', 420, 0.9) }; chain(loop(), lungs.f, lungs.g); // through the stethoscope
    his = { g: G(0), f: F('bandpass', 1500, 0.8) }; chain(loop(), his.f, his.g); // his breathing, heard beside him
    wheeze = { g: G(0), o: [388, 531, 634].map((f) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.value = 0.34; o.connect(v); o.start(); return { o, v, f }; }) }; for (const w of wheeze.o) w.v.connect(wheeze.g); // the whistle of tight airways
  }
  const ready = () => !!ac && live && enabled;
  const level = () => { if (ac) out.gain.setTargetAtTime(live && enabled ? 0.9 : 0, ac.currentTime, 0.08); };
  // One short sound made of noise: shape = [[seconds from now, level], …].
  function puff(shape, filters, at = 0) { if (!ready()) return; const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = noise; g.gain.setValueAtTime(0, t); shape.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t + dt)); chain(s, ...filters, g, out); s.start(t, Math.random() * 2, shape.at(-1)[0] + 0.05); }
  function tone(f0, f1, sec, v, at = 0, type = 'sine') { if (!ready()) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + sec); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + sec); o.connect(g); g.connect(out); o.start(t); o.stop(t + sec + 0.02); }
  const S = {
    click: () => { puff([[0.002, 0.24], [0.02, 0]], [F('bandpass', 3400, 2)]); tone(900, 420, 0.03, 0.10); },
    thud: () => tone(120, 60, 0.09, 0.20),
    cloth: (v = 0.10) => puff([[0.04, v], [0.16, v * 0.5], [0.30, 0]], [F('bandpass', 1700, 0.5)]),
    paper: () => puff([[0.02, 0.05], [0.07, 0.015], [0.12, 0.05], [0.24, 0]], [F('highpass', 2600)]),
    glove: () => { puff([[0.10, 0.05], [0.26, 0.02], [0.30, 0]], [F('bandpass', 1500, 0.8)]); puff([[0.003, 0.20], [0.05, 0]], [F('bandpass', 1900, 1.2)], 0.30); }, // pulled on, and the cuff snaps
    strap: () => puff(Array.from({ length: 16 }, (_, i) => [0.015 + i * 0.022, i % 2 ? 0.05 : 0.18]).concat([[0.42, 0]]), [F('bandpass', 2600, 0.6)]), // hook and loop
    pump: () => puff([[0.05, 0.10], [0.16, 0.05], [0.26, 0]], [F('bandpass', 760, 0.9)]),
    steps: (n = 3) => { for (let i = 0; i < n; i++) { tone(96, 58, 0.09, 0.13, i * 0.46); puff([[0.006, 0.05], [0.06, 0]], [F('lowpass', 900)], i * 0.46); } },
    beep: () => { tone(2100, 2100, 0.09, 0.06); tone(2100, 2100, 0.12, 0.06, 0.16); },
    dial: () => { for (let i = 0; i < 4; i++) tone([770, 697, 852, 697][i], [770, 697, 852, 697][i], 0.08, 0.05, i * 0.12); for (let i = 0; i < 2; i++) { tone(440, 440, 0.55, 0.028, 0.62 + i * 0.8); tone(480, 480, 0.55, 0.028, 0.62 + i * 0.8); } },
    valve: () => { tone(1500, 1200, 0.05, 0.05); puff([[0.06, 0.12], [0.45, 0.03], [0.6, 0]], [F('highpass', 3200)]); },
    puff: () => { for (const at of [0, 0.8]) puff([[0.01, 0.20], [0.14, 0.12], [0.22, 0]], [F('highpass', 2800)], at); },
    sharps: () => { puff([[0.003, 0.16], [0.05, 0]], [F('bandpass', 1300, 1)], 0.35); tone(420, 260, 0.06, 0.07, 0.35); }, // dropped in the sharps box
    door: () => { tone(210, 120, 0.12, 0.10); puff([[0.05, 0.05], [0.5, 0.02], [0.9, 0]], [F('lowpass', 700)]); },
    wheels: () => { for (let i = 0; i < 9; i++) puff([[0.02, 0.05], [0.12, 0.02], [0.2, 0]], [F('lowpass', 480 + (i % 3) * 80)], i * 0.17); },
    beat: (strong) => { const v = strong ? 0.42 : 0.11; tone(62, 40, 0.10, v); tone(330, 210, 0.07, v * 0.34); }, // the second part is for small speakers
    radio: () => puff([[0.004, 0.05], [0.05, 0.02], [0.11, 0]], [F('bandpass', 1900, 1.4)]), // the desk phone picked up
    gas: (yes) => { gasOn = yes; },
  };
  // Called every frame. breath = his place in the breath (0 to 1; breathing in up to 0.42). wheezy 0 to 1: how tight his airways are.
  function frame(t, { breath = 0, effort = 0, near = 0, wheezy = 0, quiet = 0, steth = null } = {}) {
    if (!ready()) return;
    const c = ac.currentTime, into = breath < 0.42, w = Math.sin(Math.PI * (into ? breath / 0.42 : (breath - 0.42) / 0.58)), hush = steth ? 0.15 : 1;
    air.gain.setTargetAtTime((0.010 + 0.002 * Math.sin(t * 0.3)) * hush, c, 0.3); hum.gain.setTargetAtTime(0.0035 * hush, c, 0.3); gas.gain.setTargetAtTime(gasOn ? 0.012 * hush : 0, c, 0.2);
    his.f.frequency.setTargetAtTime(into ? 1700 : 1150, c, 0.05); his.g.gain.setTargetAtTime(near * (0.016 + 0.045 * effort) * w * (into ? 1 : 0.8) * hush, c, 0.04);
    lungs.f.frequency.setTargetAtTime(into ? 460 : 320, c, 0.05); lungs.g.gain.setTargetAtTime(steth ? steth.level * (1 - 0.6 * quiet) * w * (into ? 0.85 : 0.5) : 0, c, 0.03);
    wheeze.g.gain.setTargetAtTime(wheezy * (1 - 0.7 * quiet) * w * (into ? 0.18 : 1) * (steth ? 0.13 : 0.012 * near), c, 0.04); for (const x of wheeze.o) x.o.frequency.setTargetAtTime(x.f * (1 - 0.10 * breath) + 7 * Math.sin(t * 5 + x.f), c, 0.05);
  }
  return {
    ...S, frame, start() { start(); live = true; ac?.resume?.(); level(); },
    pause(p) { live = !p; level(); }, set(v) { enabled = v; level(); }, get enabled() { return enabled; },
    close() { live = false; ac?.close?.(); ac = null; gasOn = false; },
  };
}
