// Thorn puzzle solver ("lights out"): clicking a mushroom flips the thorns on
// it and on the mushrooms directly above, below, left and right of it. Find
// the clicks that leave no thorns.
//
// solve(cells)
//   cells  number[][]  -1 no mushroom, 0 mushroom without thorns, 1 with thorns
// Returns {ok: true, clicks, count, unique} where clicks[r][c] is true for
// each mushroom to click once (order does not matter) and the answer uses as
// few clicks as possible; or {ok: false, reason}.
(function (root) {
  'use strict';

  const STEPS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

  function solve(cells) {
    const R = cells.length, C = R ? cells[0].length : 0;
    const id = [], at = [];
    for (let r = 0; r < R; r++) {
      id.push([]);
      for (let c = 0; c < C; c++) {
        if (cells[r][c] >= 0) { id[r].push(at.length); at.push([r, c]); } else id[r].push(-1);
      }
    }
    const n = at.length;
    if (!n) return { ok: false, reason: 'There are no mushrooms on the grid.' };

    // Row i says: the clicks that reach mushroom i must add up to its thorns
    // (mod 2). Column n holds that target.
    const m = [];
    for (let i = 0; i < n; i++) {
      const row = new Uint8Array(n + 1);
      const [r, c] = at[i];
      for (const [dr, dc] of STEPS) {
        const a = r + dr, b = c + dc;
        if (a >= 0 && b >= 0 && a < R && b < C && id[a][b] >= 0) row[id[a][b]] = 1;
      }
      row[n] = cells[r][c] ? 1 : 0;
      m.push(row);
    }

    const pivotCol = [];
    let rank = 0;
    for (let col = 0; col < n && rank < n; col++) {
      let p = -1;
      for (let k = rank; k < n; k++) if (m[k][col]) { p = k; break; }
      if (p < 0) continue;
      const t = m[rank]; m[rank] = m[p]; m[p] = t;
      for (let k = 0; k < n; k++) {
        if (k === rank || !m[k][col]) continue;
        const a = m[k], b = m[rank];
        for (let j = col; j <= n; j++) a[j] ^= b[j];
      }
      pivotCol.push(col);
      rank++;
    }
    for (let k = rank; k < n; k++) {
      if (m[k][n]) return { ok: false, reason: 'No set of clicks clears these thorns. Check the thorns and the shape of the grid.' };
    }

    const isPivot = new Uint8Array(n);
    for (const col of pivotCol) isPivot[col] = 1;
    const free = [];
    for (let col = 0; col < n; col++) if (!isPivot[col]) free.push(col);

    // With free columns there are several answers; try them all (when that is
    // a sensible number) and keep the one with the fewest clicks.
    const build = (mask) => {
      const x = new Uint8Array(n);
      free.forEach((col, i) => { x[col] = (mask >> i) & 1; });
      for (let k = 0; k < rank; k++) {
        let v = m[k][n];
        for (const col of free) if (x[col] && m[k][col]) v ^= 1;
        x[pivotCol[k]] = v;
      }
      return x;
    };
    const weight = (x) => { let s = 0; for (let i = 0; i < n; i++) s += x[i]; return s; };
    let best = build(0), bestW = weight(best);
    if (free.length && free.length <= 16) {
      for (let mask = 1; mask < (1 << free.length); mask++) {
        const x = build(mask), w = weight(x);
        if (w < bestW) { best = x; bestW = w; }
      }
    }

    const clicks = cells.map((row) => row.map(() => false));
    for (let i = 0; i < n; i++) if (best[i]) clicks[at[i][0]][at[i][1]] = true;
    return { ok: true, clicks, count: bestW, unique: free.length === 0 };
  }

  // Click one mushroom: flips it and its four neighbours, in place.
  function press(cells, r, c) {
    for (const [dr, dc] of STEPS) {
      const a = r + dr, b = c + dc;
      if (a >= 0 && b >= 0 && a < cells.length && b < cells[0].length && cells[a][b] >= 0) cells[a][b] ^= 1;
    }
  }

  const api = { solve, press };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TBThorns = api;
})(typeof self !== 'undefined' ? self : this);
