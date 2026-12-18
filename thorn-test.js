// node thorn-test.js — checks the thorn solver, including the 6 x 6 puzzle
// read from a screenshot on 2026-12-17.
const { solve, press } = require('./thorn-solver.js');

// T = thorns, o = mushroom without thorns, - = no mushroom.
function parse(text) {
  return text.split('\n').map((line) => [...line].map((ch) => (ch === 'T' ? 1 : ch === 'o' ? 0 : -1)));
}

function check(name, text, expect) {
  const cells = parse(text);
  const res = solve(cells);
  let good = res.ok === expect.ok;
  if (res.ok) {
    const left = cells.map((row) => row.slice());
    let n = 0;
    res.clicks.forEach((row, r) => row.forEach((v, c) => { if (v) { n++; if (cells[r][c] < 0) good = false; press(left, r, c); } }));
    if (left.some((row) => row.some((v) => v === 1))) good = false; // thorns remain
    if (n !== res.count) good = false;
    if (expect.count !== undefined && res.count !== expect.count) good = false;
    if (expect.unique !== undefined && res.unique !== expect.unique) good = false;
    if (expect.clicks && res.clicks.map((row) => row.map((v) => (v ? 'X' : '.')).join('')).join('\n') !== expect.clicks) good = false;
  }
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${res.ok ? `  clicks=${res.count} unique=${res.unique}` : '  -> ' + res.reason}`);
  if (!good) process.exitCode = 1;
}

check('6x6 screenshot puzzle', 'oooooT\noooTTT\nooTToo\noTooTo\noTTooT\nTTToTT', {
  ok: true, count: 18, unique: true,
  clicks: '.X.X.X\nXX.X..\n.X.X..\n..XXX.\n.X..XX\nX.X.XX',
});
check('already clear', 'ooo\nooo', { ok: true, count: 0 });
check('one click in the middle', 'oTo\nTTT\noTo', { ok: true, count: 1, clicks: '...\n.X.\n...' });
check('5x5 all thorns, fewest of four answers', 'TTTTT\nTTTTT\nTTTTT\nTTTTT\nTTTTT', { ok: true, count: 15, unique: false });
check('5x5 with no answer', 'Toooo\nooooo\nooooo\nooooo\nooooo', { ok: false });
check('plus shape, gaps ignored', '-T-\nTTT\n-T-', { ok: true, count: 1, clicks: '...\n.X.\n...' });
check('L shape', 'T-\nTT', { ok: true, count: 1 });
check('no mushrooms', '--\n--', { ok: false });
