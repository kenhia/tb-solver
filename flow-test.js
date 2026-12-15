// node flow-test.js — checks the path solver, including the flower puzzle
// solved by hand on 2026-12-14.
const { solve } = require('./flow-solver.js');

// Letters are pairs, '.' empty, '#' wall.
function parse(text) {
  return text.split('\n').map((line) => [...line].map((ch) => (ch === '.' ? 0 : ch === '#' ? -1 : ch.charCodeAt(0) - 64)));
}

function check(name, text, expect) {
  const cells = parse(text);
  const t = Date.now();
  const res = solve(cells);
  const ms = Date.now() - t;
  let good = res.ok === expect.ok;
  if (res.ok) {
    const seen = new Set();
    for (const k in res.paths) {
      const path = res.paths[k];
      const [r0, c0] = path[0];
      const [r1, c1] = path[path.length - 1];
      if (cells[r0][c0] !== +k || cells[r1][c1] !== +k) good = false;
      path.forEach(([r, c], i) => {
        const key = r + ',' + c;
        if (seen.has(key)) good = false;
        seen.add(key);
        if (cells[r][c] !== 0 && cells[r][c] !== +k) good = false;
        if (i && Math.abs(r - path[i - 1][0]) + Math.abs(c - path[i - 1][1]) !== 1) good = false;
      });
    }
    if (expect.filled !== undefined && res.filled !== expect.filled) good = false;
  }
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}  (${ms} ms)${res.ok ? `  filled=${res.filled}` : '  -> ' + res.reason}`);
  if (!good) process.exitCode = 1;
  return res;
}

const flowers = [
  'A..........',
  '........BC.',
  '...........',
  '..D.....E..',
  '...........',
  '.....F...G.',
  '.........F.',
  '.........G.',
  '...........',
  '........DCA',
  'B.........E',
].join('\n');

const res = check('flower puzzle 11x11', flowers, { ok: true, filled: true });
if (res.ok) {
  const out = parse(flowers).map((row) => row.map(() => '.'));
  for (const k in res.paths) for (const [r, c] of res.paths[k]) out[r][c] = String.fromCharCode(64 + +k);
  console.log(out.map((row) => '      ' + row.join('')).join('\n'));
}

check('5x5 classic', 'A.B.D\n..C.E\n.....\n.B.D.\n.ACE.', { ok: true, filled: true });
check('cannot fill, still connects', 'AA.', { ok: true, filled: false });
check('crossing pairs (impossible)', 'AB\nBA', { ok: false });
check('wall forces detour', 'A#A\n...', { ok: true, filled: true });
check('unpaired colour', 'A..\n...', { ok: false });
check('empty 9x9, two corners', ['A........', ...Array(7).fill('.........'), '........A'].join('\n'), { ok: true });
