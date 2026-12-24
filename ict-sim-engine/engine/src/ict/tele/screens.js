// ict/tele/screens.js — this task's own panels, built from the shared player's kit (engine/caseplayer.js). They only show and offer; every
// pick goes back through the player to logic.js. Nothing here is graded, and nothing is really sent or dialled.
import { fieldOptions } from './logic.js';

export function screens(kit) {
  const { esc, C, coach, part, note, chip, rows, select, base } = kit, c = () => kit.run.c;
  const situation = () => part('Situation', `<ul class="cp-sit">${c().situation.map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}${/[.?]$/.test(v) ? '' : '.'}</li>`).join('')}</ul>`);
  const onHand = () => part('Your kit', note(c().kit));
  const line = (v) => C().LINES.find((l) => l.v === v), text = (list, v) => list.find((o) => o.v === v)?.t || '';
  const span = (html) => `<div class="cp-span">${html}</div>`;
  const button = (kind, v, label, name) => `<button type="button" class="cp-chip" data-cp="pick" data-kind="${kind}" data-v="${v}" aria-label="${esc(name)}">${esc(label)}</button>`;

  // One line of the PACE card: what it is, whether it connected, and whether it is encrypted once the learner has checked.
  function paceLine(l, a) {
    const tried = a.tried.includes(l.v), up = tried && c().lines[l.v] === 'up', checked = a.secured.includes(l.v), open = a.line === l.v;
    const st = !tried ? '' : !up ? 'No connection.' : `${open ? 'Connected.' : 'Connected, not in use.'}${checked ? (l.secure ? ' Secure: it is encrypted.' : ' Not secure: it is not encrypted.') : ''}`;
    const act = !tried ? button('line', l.v, 'Try it', `Try ${l.name}`) : !up ? '' : !open ? button('line', l.v, 'Use it', `Use ${l.name}`) : checked ? '' : button('secure', l.v, 'Check security', `Check that ${l.name} is secure`);
    return `<li class="${tried ? (up ? 'up' : 'down') : ''}"><span class="k" aria-hidden="true">${l.k}</span><div><b>${esc(l.name)}: ${esc(l.t.toLowerCase())}</b><small>${esc(l.carries)}</small></div>${act}${st ? `<span class="st" role="status">${esc(st)}</span>` : ''}</li>`;
  }

  // What the consultant hears or reads: the learner's own script, word for word.
  const script = (a) => `<ul class="cp-sum">${C().FIELDS.filter((f) => a.script[f.id]).map((f) => `<li><b>${esc(f.label)}</b> ${esc(text(fieldOptions(f, c()), a.script[f.id]))}</li>`).join('')}</ul>`;
  const me = (html) => `<li class="mine">${html}</li>`, sys = (t) => `<li class="sys">${esc(t)}</li>`, them = (t) => `<li><b>${esc(c().consult.name)}</b>${esc(t)}</li>`;

  function talk(a) {
    const k = c().consult, sent = a.mode === 'message', lacks = c().needsPhotos && C().PHOTOS.some((p) => p.need && !a.photos.includes(p.v));
    const out = [me(`<b>You${a.specialty ? `, to ${esc(text(C().SPECIALTIES, a.specialty).toLowerCase())}` : ''}</b>${a.opening.map((v) => `${esc(text(C().OPENING, v))}.`).join(' ')}${script(a)}${sent && a.photos.length ? `<p>${a.photos.length} photo${a.photos.length > 1 ? 's' : ''} attached.</p>` : ''}${a.toldGiven.length ? `<p>Done before this ${sent ? 'message' : 'call'}: ${esc(a.toldGiven.map((v) => { const t = text(C().TREATMENTS, v); return /^(Clean|Wound)/.test(t) ? t.toLowerCase() : t; }).join(', '))}.</p>` : ''}`),
      sys(`Simulated consult. ${sent && k.wait ? k.wait : `Connected: ${line(a.line).name.toLowerCase()} line.`}`), them(`${lacks ? k.noPhotos : k.hello} ${k.question}`)];
    if (a.reply) out.push(me(esc(text(k.answers, a.reply))), them(k.advice));
    if (a.limits) { const l = k.limits.find((x) => x.v === a.limits); out.push(me(esc(l.t)), them(l.reply)); }
    if (a.readback) out.push(me(esc(text(k.readbacks, a.readback))), them(k.bye), sys('End of the consult.'));
    return `<ul class="cp-talk" aria-live="polite">${out.join('')}</ul>`;
  }
  const beat = (label, kind, list) => `<div class="cp-now">${part(label, `<div class="cp-chips cp-stack">${list.map((o) => chip(kind, o.v, o.t, false)).join('')}</div>`)}</div>`;

  function call(a) {
    const k = c().consult;
    if (a.sent) return span(talk(a) + (!a.reply ? beat('Your answer', 'reply', k.answers) : !a.limits ? `<div class="cp-part">${onHand()}</div>${beat('Can you do all of that?', 'limits', k.limits)}` : !a.readback ? beat('Read it back', 'readback', k.readbacks) : ''));
    const message = a.mode === 'message', what = a.mode ? C().MODE_NAME[a.mode] : '', over = a.line ? line(a.line).name.toLowerCase() : '';
    const note1 = a.video ? 'The video froze and the call dropped. You reached no one.' : a.messaged ? 'Message sent. There is no reply yet.' : '';
    // Instruction opens the line only when the rest of this screen is chosen; Evaluation never holds it back.
    const ready = !coach() || kit.left('call').length === 1;
    return part('Who you need', select('specialty', C().SPECIALTIES, a.specialty, 'Who you need'))
      + part('What you say first', `<div class="cp-rows">${rows('opening', C().OPENING, a.opening, true)}</div>`)
      + (message ? '' : part('Who gets the line up', `<div class="cp-rows">${rows('caller', C().CALLER, a.caller)}</div>`))
      + part(message ? 'Send it' : 'Call', `${note1 ? `<p class="cp-reply" role="status">${esc(note1)}</p>` : ''}${what || over ? note(`Set up: ${[what, over && `${over} line`].filter(Boolean).join(', ')}.`) : ''}<div class="cp-chips"><button type="button" class="primary" data-cp="pick" data-kind="connect" data-v="go"${ready ? '' : ' disabled'}>${message ? 'Send the message' : 'Make the call'}</button></div>`, 'simulated');
  }

  // What the learner wrote down on the call, so the plan can be carried out from it. The words are the consultant's own.
  const fromCall = (a) => part('Notes from the consult', a.reply ? `<p class="cp-reply">${esc(c().consult.advice.replace(/ Can you do all of that there\?$/, ''))}</p>${a.limits ? `<p class="cp-reply">${esc(c().consult.limits.find((x) => x.v === a.limits).reply)}</p>` : ''}` : note('No advice received yet.'));

  const photo = (p, a, pics) => { const on = a.photos.includes(p.v); return `<label class="cp-photo${on ? ' on' : ''}">${pics[p.v] ? `<img src="${pics[p.v]}" alt="">` : ''}<span><input type="checkbox" name="photo" data-kind="photo" value="${p.v}"${on ? ' checked' : ''}>${esc(p.t)}</span></label>`; };

  return {
    ask: (a) => situation() + base.ask(a),
    talk: (a) => situation() + base.talk(a),
    look: (a) => base.examine(a),
    priority: (a) => situation() + part('Consult priority', `<div class="cp-rows">${rows('priority', C().PRIORITIES, a.priority)}</div>`),
    pace: (a) => part('PACE card', `<ul class="cp-lines">${C().LINES.map((l) => paceLine(l, a)).join('')}</ul>`, 'simulated'),
    mode: (a) => part('How to reach them', `<div class="cp-rows">${rows('mode', C().MODES_OF, a.mode)}</div>`),
    script: (a) => span(situation() + onHand()) + C().FIELDS.map((f) => part(f.label, select(`script.${f.id}`, fieldOptions(f, c()), a.script[f.id], f.label))).join(''),
    photos: (a) => (c().needsPhotos ? part('Photos', `<div class="cp-photos">${C().PHOTOS.map((p) => photo(p, a, kit.scene.photos?.() || {})).join('')}</div>`, 'simulated')
      + part('Before you send', `<div class="cp-rows">${rows('geo', [{ v: 'off', t: 'Remove the location tags from the photos' }], a.geo ? ['off'] : [], true)}</div>`) : part('Photos', note(C().NO_PHOTOS))),
    call,
    treat: (a) => { const named = (v) => C().TREATMENTS.find((t) => t.v === v).t;
      return fromCall(a) + part('Given', `<div class="cp-slot${a.given.length ? ' on' : ''}">${a.given.length ? esc(a.given.map(named).join(', then ')) : 'Drag an item from the tray onto the patient'}</div>`)
        + part(C().SIG_LABEL[c().protocol], select('sig', C().SIGS.filter((s) => s.for.includes(c().protocol)), a.sig, C().SIG_LABEL[c().protocol]))
        + part('Evacuation', `<div class="cp-rows">${rows('evac', C().EVACS, a.evac)}</div>`); },
    recheck: (a) => (a.redo && !a.rechecked ? note('You treated him after your last check. These readings start over.') : '') + base.recheck(a) + part('When you report back', select('followup', C().FOLLOWUPS, a.followup, 'When you report back')),
  };
}
