// ict/gi/screens.js — this task's own panels, built from the shared player's kit (engine/caseplayer.js). They only show and offer; every pick
// goes back through the player to logic.js. Nothing here is graded.
export function screens(kit) {
  const { C, coach, part, note, chip, select, said, base } = kit, c = () => kit.run.c;

  // The belly exam. He lies back first; the buttons sit above what was found, so they do not move as the findings grow. The newest finding
  // is on top, right under the buttons.
  function examine(a) {
    const down = !!kit.scene?.lying, find = (list, v) => list.find((x) => x.v === v)?.t;
    const buttons = C().EXAM.filter((x) => !x.tool && (down || x.v === 'look')).map((x) => chip('exam', x.v, x.t, a.exam.includes(x.v))).join('');
    const found = [...a.did].reverse().map((v) => [find(C().EXAM, v) || find(C().AREAS, v), c().found[v] || c().belly[v]]);
    return `<div class="cp-part cp-top"><div class="cp-chips">${chip('posture', down ? 'sitting' : 'lying', down ? 'Let him sit up' : 'Ask him to lie back', false)}</div></div>`
      + (down ? part('Press each area', `<div class="cp-areas">${C().AREAS.map((x) => chip('belly', x.v, x.t, a.belly.includes(x.v))).join('')}</div>`, 'his right and left, over his shirt') : '')
      + part('Look, listen, bump', `<div class="cp-chips">${buttons}</div>${!coach() || a.exam.includes('steth') ? '' : `<p class="cp-reply">${down ? 'To listen, put the stethoscope on his belly.' : 'He lies back for the rest.'}</p>`}`)
      + (a.looked ? part('What you feel', note(c().feel)) : '') + said('What you find', found);
  }

  return {
    examine,
    look: (a) => (kit.scene?.lying ? examine(a) + base.ask(a) : base.ask(a) + examine(a)),
    recheck: (a) => (a.redo && !a.rechecked ? note('You started the fluids after your last check. These readings start over.') : '') + base.recheck(a)
      + part('How often to recheck', select('interval', C().EVERY, a.interval, 'How often to recheck')
        + (coach() && a.interval && !c().intervals.includes(a.interval) ? `<p class="cp-note cp-taught">${kit.esc(C().ERRORS.GI_INTERVAL_5.coach)}</p>` : '')),
  };
}
