// ict/dental/screens.js — this task's own panels, built from the shared player's kit (engine/caseplayer.js). They only show and offer; every
// pick goes back through the player to logic.js. Nothing here is graded.
export function screens(kit) {
  const { esc, C, coach, part, note, chip, rows, select, said, base } = kit, c = () => kit.run.c;
  const text = (list, v) => list.find((o) => o.v === v)?.t || '';
  const done = (list, picked) => [...picked].reverse().map((v) => list.find((x) => x.v === v)).filter(Boolean); // newest first
  const results = (label, list, picked) => said(label, done(list, picked).map((x) => [x.t, c().found[x.v]]));
  const slot = (names, empty) => `<div class="cp-slot${names.length ? ' on' : ''}">${esc(names.length ? names.join(', then ') : empty)}</div>`;
  const examine = (a) => part('Examine', `<div class="cp-chips cp-stack">${C().EXAM.map((x) => chip('exam', x.v, x.t, a.exam.includes(x.v))).join('')}</div>${coach() && !a.looked ? note(C().CARE[c().protocol].tap) : ''}`)
    + results('What you find', C().EXAM, a.exam);

  return {
    airway: (a) => {
      const gauze = a.airway.includes('gauze');
      return (coach() ? part('Your hands', note(a.gloves ? C().COPY.gloves : 'No gloves or eye protection yet. Tap them in the tray.')) : '')
        + part('Checks', `<div class="cp-chips cp-stack">${C().AIRWAY.map((x) => chip('airway', x.v, x.t, a.airway.includes(x.v))).join('')}</div>`)
        + results('What you find', C().AIRWAY, a.airway)
        + (gauze ? part('In the mouth', slot([c().bleeds ? 'Gauze pressed firmly on the socket. The bleeding slows to almost nothing.' : 'Gauze'], '')) : '')
        + part('How he sits', `<div class="cp-rows">${rows('position', C().POSITIONS, a.position)}</div>`, coach() && !c().bleeds ? 'optional for him' : '');
    },
    look: examine,
    examine,
    identify: (a) => part('What you found', `<div class="cp-rows">${rows('problem', C().PROBLEMS, a.problem, true)}</div>`, 'tick every one')
      + (coach() ? part('How to tell them apart', `<ul class="cp-said">${C().PROBLEMS.map((p) => `<li><b>${esc(p.t)}</b><p class="cp-note">${esc(p.sign)}</p></li>`).join('')}</ul>${note('Some of these signs come from older Navy training manuals. They are not current Army doctrine.')}`) : ''),
    treat: (a) => {
      const pain = a.given.some((v) => ['ibuprofen', 'acetaminophen'].includes(v)), infection = a.given.includes('antibiotic');
      return part('Given', slot(a.given.map((v) => text(C().TREATMENTS, v)), 'Drag an item from the tray to his mouth'))
        // Instruction opens each set of directions once its medicine is given; Evaluation always shows both, so it hints at neither.
        + (!coach() || pain ? part('Pain medicine directions', select('sig', C().SIGS, a.sig, 'Pain medicine directions')) : '')
        + (!coach() || infection ? part('Antibiotic directions', select('absig', C().ABSIGS, a.absig, 'Antibiotic directions'), coach() ? '' : 'if you gave one') : '');
    },
    filling: (a) => part('Steps', `<div class="cp-chips cp-stack">${C().FILL_BUTTONS.map((v) => chip('fill', v, text(C().FILL, v), a.fill.includes(v))).join('')}</div>${note('The syringe, gauze and filling are in the tray.')}`)
      + said('What you did', done(C().FILL, a.fill).map((x) => [x.t, x.did]))
      + (!c().fill && a.given.some((v) => ['gauze', 'irrigate'].includes(v)) ? part('Given', slot(a.given.map((v) => text(C().TREATMENTS, v)), '')) : '') // no tooth to fill: what is used here is a treatment (logic.js, record)
      + (!coach() || a.fill.length === C().FILL.length ? part('Tell him', `<div class="cp-rows">${rows('aftercare', C().AFTERCARE, a.aftercare, true)}</div>`) : ''),
    tooth: (a) => (c().tooth ? part('Handle it', `<div class="cp-rows">${rows('hold', C().HOLDS, a.hold)}</div>`) + part('Keep it', `<div class="cp-rows">${rows('store', C().STORES, a.store)}</div>`) : part('Tooth', note(C().NO_TOOTH))),
    evac: (a) => part('Where he goes', `<div class="cp-rows">${rows('evac', C().EVACS, a.evac)}</div>`)
      + (a.evac === 'now' ? part('Who goes with him', `<div class="cp-rows">${rows('escort', C().ESCORTS, a.escort)}</div>`) : '')
      + (a.evac === 'routine' ? part('Review before he leaves', select('review', C().REVIEWS, a.review, 'Who reviews this patient with you')) + part('Tell him', `<div class="cp-rows">${rows('returnIf', C().RETURN_IF, a.returnIf, true)}</div>`) : ''),
    recheck: (a) => (a.redo && !a.rechecked ? note('You controlled the bleeding after your last check. These readings start over.') : '') + base.recheck(a),
  };
}
