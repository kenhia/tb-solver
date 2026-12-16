// node pipe-test.js — checks the pipe solver, including the 7 x 9 puzzle read
// from a screenshot on 2026-12-15, which has exactly one answer.
const { solve, typeOf } = require('./pipe-solver.js');

const BIT = { N: 1, E: 2, S: 4, W: 8 };
// Each square is the sides it is open to, e.g. "NES"; "." is no piece (or, in
// an expected answer, a piece that is not used).
function parse(text) {
  return text.trim().split('\n').map((line) => line.trim().split(/\s+/).map((tok) => (tok === '.' ? 0 : [...tok].reduce((m, ch) => m | BIT[ch], 0))));
}

function check(name, text, ports, expect, opts) {
  const cur = parse(text);
  const types = cur.map((row) => row.map(typeOf));
  const t = Date.now();
  const res = solve(types, cur, ports, opts);
  const ms = Date.now() - t;
  let good = res.ok === expect.ok;
  if (res.ok) {
    const R = cur.length, C = cur[0].length;
    const at = (r, c) => (r < 0 || c < 0 || r >= R || c >= C ? -1 : res.grid[r][c]);
    const isPort = (r, c, side) => ports.some((p) => p.r === r && p.c === c && p.side === side);
    const step = [[1, -1, 0, 4], [2, 0, 1, 8], [4, 1, 0, 1], [8, 0, -1, 2]];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const m = res.grid[r][c];
      if (!m) continue;
      if (typeOf(m) !== types[r][c]) good = false; // same piece, only turned
      for (const [bit, dr, dc, opp] of step) {
        const other = at(r + dr, c + dc);
        const open = !!(m & bit);
        if (other === -1) { if (open !== isPort(r, c, bit)) good = false; }
        else if (open !== !!(other & opp)) good = false; // leak or blocked join
      }
    }
    for (const p of ports) if (!res.grid[p.r][p.c]) good = false;
    if (expect.used !== undefined && res.used !== expect.used) good = false;
    if (expect.turned !== undefined && res.turned !== expect.turned) good = false;
    if (expect.grid && JSON.stringify(res.grid) !== JSON.stringify(parse(expect.grid))) good = false;
  }
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}  (${ms} ms)${res.ok ? `  used=${res.used} turned=${res.turned}` : '  -> ' + res.reason}`);
  if (!good) process.exitCode = 1;
  return res;
}

const shown = `
ES EW SW NES ESW EW SW
NE NEW NES NEW EW SW NS
NEW NW NS ES NEW NEW NW
NW NEW NS NES ESW SW NW
NEW NES NEW NSW NS SW SW
NW NES NW NS ES NW NS
ES ESW EW ESW NEW NS SW
NE NSW NW NS EW EW NSW
NS NE EW NSW EW NEW NW`;
const answer = `
ES EW SW NES ESW EW SW
NE ESW NEW NSW NS . NS
. NE EW NW NES ESW NW
ES ESW EW ESW NEW NW .
NES NEW ESW NSW . ES SW
NE ESW NW NS ES NW NS
ES NSW . NES NEW EW NW
NE NSW . NS . . .
. NE EW NSW . . .`;
const topBottom = [{ r: 0, c: 3, side: 1 }, { r: 8, c: 3, side: 4 }];

check('7x9 screenshot puzzle, fewest turns', shown, topBottom, { ok: true, used: 50, turned: 25, grid: answer }, { minimiseTurns: true });
check('7x9 screenshot puzzle, first answer', shown, topBottom, { ok: true, grid: answer });
check('single straight', 'EW', [{ r: 0, c: 0, side: 1 }, { r: 0, c: 0, side: 4 }], { ok: true, used: 1, turned: 1 }, { minimiseTurns: true });
check('straight column, spare pieces ignored', 'NS NE\nEW NEW\nNS ES', [{ r: 0, c: 0, side: 1 }, { r: 2, c: 0, side: 4 }], { ok: true, used: 3, turned: 1 }, { minimiseTurns: true });
check('curve cannot go straight through', 'NE', [{ r: 0, c: 0, side: 1 }, { r: 0, c: 0, side: 4 }], { ok: false });
check('tee always leaks here', 'NS\nNEW\nNS', [{ r: 0, c: 0, side: 1 }, { r: 2, c: 0, side: 4 }], { ok: false });
check('two separate runs are not one system', 'NS NS', [{ r: 0, c: 0, side: 1 }, { r: 0, c: 0, side: 4 }, { r: 0, c: 1, side: 1 }, { r: 0, c: 1, side: 4 }], { ok: false });
check('gap in the grid', 'NS . NS\nNE EW NW', [{ r: 0, c: 0, side: 1 }, { r: 0, c: 2, side: 1 }], { ok: true, used: 5 });
check('opening with no pipe', '. NS', [{ r: 0, c: 0, side: 1 }], { ok: false });
