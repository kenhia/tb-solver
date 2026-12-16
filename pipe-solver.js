// Pipe puzzle solver: turn the pieces so the openings on the border are joined
// by one closed system with no leaks. Pieces that carry no water are ignored.
//
// Sides are bits: N = 1, E = 2, S = 4, W = 8. A piece's mask is the set of
// sides it is open to.
//
// solve(types, current, ports, opts)
//   types    string[][]  '' (no piece), 'S' straight, 'C' curve, 'T' tee, 'X' cross
//   current  number[][]  the mask each piece shows now (only read when
//                        opts.minimiseTurns is set); may be null
//   ports    {r, c, side}[]  openings in the border, side being the bit of the
//                        border edge of square (r, c)
//   opts     {minimiseTurns, timeLimitMs}
// Returns {ok: true, grid, used, turned, optimal} where grid[r][c] is the mask
// to turn the piece to, or 0 when the piece is not part of the system; or
// {ok: false, reason}.
(function (root) {
  'use strict';

  const ORIENTS = { S: [5, 10], C: [3, 6, 12, 9], T: [7, 14, 13, 11], X: [15] };
  const DIRS = [
    { bit: 1, opp: 4, dr: -1, dc: 0 },
    { bit: 2, opp: 8, dr: 0, dc: 1 },
    { bit: 4, opp: 1, dr: 1, dc: 0 },
    { bit: 8, opp: 2, dr: 0, dc: -1 },
  ];

  function typeOf(mask) {
    if (mask === 15) return 'X';
    if (mask === 5 || mask === 10) return 'S';
    if (ORIENTS.C.includes(mask)) return 'C';
    if (ORIENTS.T.includes(mask)) return 'T';
    return '';
  }
  function rotate(mask) { return ((mask << 1) & 15) | (mask >> 3); }

  function solve(types, current, ports, opts) {
    opts = opts || {};
    const R = types.length, C = R ? types[0].length : 0, n = R * C;
    const minimise = !!opts.minimiseTurns && !!current;
    const deadline = Date.now() + (opts.timeLimitMs || 4000);

    if (!ports || !ports.length) return { ok: false, reason: 'Mark at least one opening on the border, where the water enters or leaves.' };

    const type = new Array(n), cur = new Int8Array(n), port = new Int8Array(n);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      type[r * C + c] = types[r][c] || '';
      cur[r * C + c] = current ? current[r][c] || 0 : 0;
    }
    for (const p of ports) {
      if (p.r < 0 || p.c < 0 || p.r >= R || p.c >= C) continue;
      if (!type[p.r * C + p.c]) return { ok: false, reason: `The opening at row ${p.r + 1}, column ${p.c + 1} has no pipe next to it.` };
      port[p.r * C + p.c] |= p.side;
    }

    const sol = new Int8Array(n).fill(-1);
    let best = null, bestCost = Infinity, timedOut = false, done = false, ticks = 0;

    // Which sides of square i must be open, and which must be closed, given
    // the pieces placed so far. Packed as must | (mustNot << 4).
    function limits(i) {
      const r = (i / C) | 0, c = i % C;
      let must = 0, not = 0;
      for (const d of DIRS) {
        const nr = r + d.dr, nc = c + d.dc;
        if (nr < 0 || nc < 0 || nr >= R || nc >= C) {
          if (port[i] & d.bit) must |= d.bit; else not |= d.bit;
          continue;
        }
        const j = nr * C + nc;
        if (!type[j]) not |= d.bit;
        else if (sol[j] >= 0) { if (sol[j] & d.opp) must |= d.bit; else not |= d.bit; }
      }
      return must | (not << 4);
    }

    function connected() {
      let start = -1, wanted = 0;
      for (let i = 0; i < n; i++) if (port[i]) { wanted++; if (start < 0) start = i; }
      const seen = new Uint8Array(n), stack = [start];
      seen[start] = 1;
      let found = 0;
      while (stack.length) {
        const i = stack.pop();
        if (port[i]) found++;
        const r = (i / C) | 0, c = i % C;
        for (const d of DIRS) {
          if (!(sol[i] & d.bit)) continue;
          const nr = r + d.dr, nc = c + d.dc;
          if (nr < 0 || nc < 0 || nr >= R || nc >= C) continue;
          const j = nr * C + nc;
          if (!seen[j]) { seen[j] = 1; stack.push(j); }
        }
      }
      return found === wanted;
    }

    function dfs(cost) {
      if (done) return;
      if ((++ticks & 1023) === 0 && Date.now() > deadline) { timedOut = true; done = true; return; }
      if (cost >= bestCost) return;

      // The undecided square that water already reaches with the fewest ways to place it.
      let pick = -1, pickOpts = null;
      for (let i = 0; i < n; i++) {
        if (sol[i] >= 0 || !type[i]) continue;
        const lim = limits(i), must = lim & 15, not = lim >> 4;
        if (!must) continue;
        const fits = [];
        for (const m of ORIENTS[type[i]]) if ((m & must) === must && !(m & not)) fits.push(m);
        if (!fits.length) return;
        if (!pickOpts || fits.length < pickOpts.length) { pick = i; pickOpts = fits; if (fits.length === 1) break; }
      }

      if (pick < 0) {
        if (!connected()) return;
        best = Array.from(sol);
        bestCost = cost;
        if (!minimise) done = true;
        return;
      }

      if (minimise) pickOpts.sort((a, b) => (a === cur[pick] ? -1 : 0) - (b === cur[pick] ? -1 : 0));
      for (const m of pickOpts) {
        sol[pick] = m;
        dfs(cost + (minimise && m !== cur[pick] ? 1 : 0));
        sol[pick] = -1;
        if (done) return;
      }
    }

    dfs(0);

    if (!best) {
      return {
        ok: false,
        reason: timedOut
          ? 'Ran out of time before finding an arrangement.'
          : 'No arrangement of these pieces joins the openings without a leak. Check the shapes and the openings.',
      };
    }
    const grid = [];
    let used = 0, turned = 0;
    for (let r = 0; r < R; r++) {
      grid.push([]);
      for (let c = 0; c < C; c++) {
        const m = best[r * C + c];
        grid[r].push(m > 0 ? m : 0);
        if (m > 0) { used++; if (m !== cur[r * C + c]) turned++; }
      }
    }
    return { ok: true, grid, used, turned, optimal: !timedOut };
  }

  const api = { solve, typeOf, rotate, ORIENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TBPipes = api;
})(typeof self !== 'undefined' ? self : this);
