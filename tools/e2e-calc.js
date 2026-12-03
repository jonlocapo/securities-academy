// Calculator in the page (Node + Playwright, Chromium): node tools/e2e-calc.js
// Opens a numeric practice question from app/index.html (file://), types calculations into the calculator and checks
// what reaches the answer field and the lines under the input, failing on any error the page throws.
'use strict';
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('E2E SKIPPED: Playwright is not installed'); process.exit(0); }
const URL = 'file://' + path.resolve(__dirname, '../app/index.html');
const CASES = [
  // [typed, field (number field, 2 dp), rows under the input, rows showing Error]
  ['2+3*4', '14.00', 1, 0],
  ['q = 20/4\n20q', '100.00', 2, 0],
  ['20q\n\nq = 3+5', '160.00', 2, 0],
  ['2x+y=3\nx-5y=10\nx', '2.27', 3, 0],
  ['135%=(1+r)^5\nr', '0.06', 2, 0],
  ['log_(1/8)(64)', '-2.00', 1, 0],
  ['5/x\nx=0', '', 2, 1],
  ['2+2\n3+3', '', 2, 2],
];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('sa-state-v1', JSON.stringify({ settings: { toured: 1, sandbox: true } })); } catch (e) { /* ignore */ } });
  let found = false;
  for (let i = 1; i < 150 && !found; i++) {
    await p.addInitScript((s) => { Date.now = () => s; }, 1764000000000 + i * 7919);
    await p.goto(URL + '#/p/Q1.' + (1 + (i % 8))); await p.waitForTimeout(300);
    found = await p.evaluate(() => { const f = document.querySelector('input.num-input'); return !!f && f.getAttribute('data-calc-dp') === '2' && !f.getAttribute('data-calc-pct') && !f.getAttribute('data-calc-rel'); });
  }
  let problems = 0;
  const bad = (m) => { problems++; console.log('  FAIL ' + m); };
  if (!found) bad('no plain 2 dp number question found');
  else {
    for (const [typed, want, rows, errs] of CASES) {
      await p.click('input.num-input'); await p.waitForTimeout(60);
      await p.evaluate((t) => { const i = document.querySelector('.cq-in'); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); }, typed);
      const got = await p.evaluate(() => ({ field: document.querySelector('input.num-input').value, rows: document.querySelectorAll('.cq-line').length, errs: document.querySelectorAll('.cq-line .cq-err').length }));
      if (got.field !== want || got.rows !== rows || got.errs !== errs) bad(JSON.stringify(typed) + ' -> ' + JSON.stringify(got) + ', want field ' + JSON.stringify(want) + ', ' + rows + ' rows, ' + errs + ' errors');
    }
  }
  // an unfinished line is typeset as far as it goes, without a result
  if (found) {
    await p.evaluate(() => { const i = document.querySelector('.cq-in'); i.value = '0.07%*'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    const t = await p.evaluate(() => { const l = document.querySelector('.cq-line'); return { tex: l && l.querySelector('.cq-tex') ? l.querySelector('.cq-tex').textContent : '', val: !!(l && l.querySelector('.cq-val')) }; });
    if (!/0\.07%.*×/.test(t.tex) || t.val) bad('unfinished "0.07%*" should show 0.07% × and no value: ' + JSON.stringify(t));
  }
  // a click on the button below with the calculator open lands, though closing the calculator moves the page
  if (found) {
    await p.click('input.num-input'); await p.waitForTimeout(60);
    await p.evaluate(() => { const i = document.querySelector('.cq-in'); i.value = '2+3'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.click('.exercise > .btn-row .btn.primary'); await p.waitForTimeout(150);
    if (await p.evaluate(() => { const f = document.querySelector('.feedback'); return !f || f.hidden; })) bad('a click on Check with the calculator open did not check the answer');
  }
  errors.forEach((e) => bad('page error: ' + e));
  await b.close();
  if (problems) { console.log('E2E CALC: ' + problems + ' problem(s)'); process.exit(1); }
  console.log('E2E CALC OK (' + CASES.length + ' calculations)');
})();
