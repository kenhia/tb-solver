// node test.js — checks the solver against the puzzle solved by hand on 2026-12-10.
const { solve } = require('./solver.js');

function parse(text) {
  return text.split('\n').map((line) => [...line].map((ch) => ch === '#'));
}

function check(name, text, counts, expectOk) {
  const cells = parse(text);
  const t = Date.now();
  const res = solve(cells, counts);
  const ms = Date.now() - t;
  let good = res.ok === expectOk;
  if (res.ok) {
    // Every grid square covered exactly once, nothing outside the grid.
    const seen = new Set();
    for (const p of res.pieces) {
      for (const [r, c] of p.blocks) {
        if (!cells[r][c] || seen.has(r + ',' + c)) good = false;
        seen.add(r + ',' + c);
      }
    }
    const open = cells.flat().filter(Boolean).length;
    if (seen.size !== open) good = false;
    // No more of any type than supplied.
    const used = {};
    for (const p of res.pieces) used[p.type] = (used[p.type] || 0) + 1;
    for (const k in used) if (used[k] > (counts[k] || 0)) good = false;
  }
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}  (${ms} ms)${res.ok ? '' : '  -> ' + res.reason}`);
  if (!good) process.exitCode = 1;
}

const plus = [
  '..####..',
  '..####..',
  '########',
  '########',
  '########',
  '########',
  '..####..',
  '..####..',
].join('\n');

check('plus grid, real piece set', plus, { I: 1, T: 4, L: 2, J: 1, S: 2, Z: 2 }, true);
check('plus grid, with a 2x2', plus, { I: 1, O: 1, T: 4, L: 2, J: 1, S: 2, Z: 1 }, true);
check('plus grid, odd number of T (impossible)', plus, { I: 1, T: 3, L: 3, J: 1, S: 2, Z: 2 }, false);
check('too few pieces', plus, { I: 1, T: 4 }, false);
check('10x10 full, mixed', Array(10).fill('#'.repeat(10)).join('\n'), { I: 3, O: 4, T: 4, L: 4, J: 4, S: 3, Z: 3 }, true);
check('2x2 with a square', '##\n##', { O: 1 }, true);
check('2x2 with a bar (impossible)', '##\n##', { I: 1 }, false);
