// lanes-page.js — the Practice lanes page (D37): one job, choose between the trauma lane and the medical lanes.
// Built only when VITAL_LANES=1 until both kinds of lane go live together; the live site keeps the old page (template.html).
// Pure markup: no store, no routing. main.js owns the route, the lane review (#lnAar) and what "recent" contains.

const LANES = [
  { id: 'trauma', href: '#lane-trauma', title: 'Trauma lane', open: 'Open trauma lane', img: 'assets/lanes/trauma.webp', alt: 'A Soldier fills out a casualty card beside a training manikin.',
    text: "You reach a combat casualty in the field with your aid bag and the casualty's own first aid kit.", limit: '30 minutes', sheet: 'DA 7742',
    steps: ['Care under fire', 'Tactical field care', 'Detailed physical exam', 'Tactical evacuation care'] },
  { id: 'medical', href: '#lane-medical', title: 'Medical lanes', open: 'Open medical lanes', img: 'assets/lanes/medical.webp', alt: "A medic listens to a patient's chest with a stethoscope.",
    text: 'You see a sick-call patient at the battalion aid station after hours, with no provider there.', limit: '15 minutes', sheet: 'DA 7741',
    steps: ['Scene size-up', 'Primary assessment', 'History and secondary assessment', 'Focused physical exam', 'Reassessment'] },
];
const HOW = [
  ['Get the scene', 'Read where you are, what you have and who the patient is. The clock starts only when you press Begin.'],
  ['Work the patient', 'Assess, treat and make your decisions in order, on one patient, without stopping between tasks.'],
  ['Review your run', 'You get a practice GO or NO-GO, then see each step you missed and why it matters.'],
];
export const RECENT = 3; // recent lanes shown before "Show all"

const card = (l) => `<article class="ln-lane" data-lane-card="${l.id}">
  <div class="ln-photo"><img src="${l.img}" alt="${l.alt}" width="1000" height="455" decoding="async"></div>
  <div class="ln-title"><h2>${l.title}</h2><p>${l.text}</p></div>
  <div class="ln-act"><dl class="ln-facts"><div><dt>Time limit</dt><dd>${l.limit}</dd></div><div><dt>Grade sheet</dt><dd>${l.sheet}</dd></div></dl><a class="btn primary" href="${l.href}">${l.open}</a></div>
  <div class="ln-steps"><h3>What you work through</h3><ol>${l.steps.map((s) => `<li>${s}</li>`).join('')}</ol></div></article>`;

// The whole page, put in place of the old one once at start-up. #lnAar, #lnMain and #lnHist keep their ids.
export const lanesPage = () => `<div id="lnAar" hidden></div>
<div id="lnMain">
  <header class="ln-head"><h1 id="lnTitle" tabindex="-1">Practice lanes</h1><p>A task practices one skill. A lane gives you one patient, from first contact to handoff, with the clock running.</p></header>
  <div class="ln-pick" id="lnPick">${LANES.map(card).join('')}</div>
  <p class="ln-note">Training aid. Supplements hands-on training. Practice lanes are not official Medic Tables and give no Table credit.</p>
  <div class="ln-more"><section aria-labelledby="lnHowT"><h2 id="lnHowT">How a lane works</h2><ol class="ln-how">${HOW.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ol></section>
    <section id="lnHist" aria-labelledby="lnHistT"></section></div>
</div>`;

// The lower right: where to start for a medic with no lanes yet, or the latest lanes. rows: { title, when, status, label, href }, already escaped.
export function lanesRecent(rows, all = false) {
  if (!rows.length) return `<div class="ln-new"><h2 id="lnHistT">New to VITAL?</h2><p>Start with a single task. You can practice it with coaching first, then come back here and put it all together.</p><a class="btn" href="#catalog">Go to the task catalog</a></div>`;
  const li = (r) => `<li><span><b>${r.title}</b><small>${r.when}</small></span><span class="res ${r.cls}">${r.label}</span>${r.href ? `<a class="btn sm" href="${r.href}" aria-label="Review ${r.title}, ${r.when}">Review</a>` : '<span></span>'}</li>`;
  return `<h2 id="lnHistT">Recent lanes</h2><ul class="ln-rec">${(all ? rows : rows.slice(0, RECENT)).map(li).join('')}</ul>${rows.length > RECENT && !all ? `<button class="lnk ln-all" type="button" data-ln-all>Show all ${rows.length} lanes</button>` : ''}`;
}
