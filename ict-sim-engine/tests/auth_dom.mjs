// auth_dom.mjs — verifies all auth-related IDs exist in template.html
// Run from repo root: node ict-sim-engine/tests/auth_dom.mjs
import fs from 'node:fs';

const html = fs.readFileSync('ict-sim-engine/engine/template.html', 'utf8');
const ids = [
  'v-landing', 'v-login', 'v-register',
  'authEmail', 'authPassword', 'authError', 'authSubmit',
  'regName', 'regRank', 'regMos', 'regUnit', 'regEmail',
  'regPassword', 'regConfirm', 'regError', 'regSubmit',
  'authToLogin', 'authToRegister', 'loginToRegister', 'registerToLogin',
  'syncStatus', 'syncNow',
  'v-forgot', 'forgotLink', 'forgotEmail', 'forgotSubmit', 'forgotMsg', 'forgotBack',
  'v-reset-password', 'resetPw', 'resetPwConfirm', 'resetSubmit', 'resetMsg', 'rsBody',
];
let fail = 0;
for (const id of ids) {
  if (!html.includes(`id="${id}"`)) {
    console.error(`MISSING: id="${id}"`);
    fail++;
  }
}
console.log(fail ? `auth_dom: ${fail} missing IDs` : 'auth_dom: all IDs present');
process.exit(fail ? 1 : 0);
