// Talebound flower puzzle solver: join each matching pair with a path that
// moves only horizontally or vertically; paths never cross or share a square.
(function (root) {
  'use strict';

  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];

  // cells[r][c]: 0 = empty, -1 = wall, k > 0 = an endpoint of pair k.
  // Returns {ok: true, paths: {k: [[r, c], ...]}, filled, tidy} or {ok: false, reason}.
  // Tries three passes: fill every square with paths that never double back
  // beside themselves, then fill every square, then just connect the pairs.
  function solve(cells, opts) {
    const timeLimit = (opts && opts.timeLimitMs) || 8000;
    const H = cells.length;
    const W = H ? cells[0].length : 0;
    const ends = {};
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const v = cells[r][c];
      if (v > 0) (ends[v] = ends[v] || []).push([r, c]);
    }
    const colours = Object.keys(ends).map(Number).sort((a, b) => a - b);
    if (!colours.length) return { ok: false, reason: 'Place the flowers first: two squares of each colour.' };
    for (const k of colours) {
      if (ends[k].length !== 2) {
        return { ok: false, reason: `Colour ${k} has ${ends[k].length} square(s); each colour needs exactly two.`, colour: k };
      }
    }

    const passes = [
      { fill: true, tidy: true },
      { fill: true, tidy: false },
      { fill: false, tidy: true },
    ];
    let timedOut = false;
    for (const pass of passes) {
      const res = run(cells, H, W, ends, colours, pass, timeLimit);
      if (res.ok) return res;
      if (res.timedOut) timedOut = true;
    }
    return {
      ok: false,
      reason: timedOut
        ? `No solution found within the time limit. Check the flower positions.`
        : 'These flowers cannot all be connected. Check the positions.',
    };
  }

  function run(cells, H, W, ends, colours, pass, timeLimit) {
    const N = H * W;
    const grid = new Int16Array(N);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) grid[r * W + c] = cells[r][c];
    const head = {}, target = {}, done = {}, paths = {};
    for (const k of colours) {
      head[k] = ends[k][0][0] * W + ends[k][0][1];
      target[k] = ends[k][1][0] * W + ends[k][1][1];
      done[k] = false;
      paths[k] = [head[k]];
    }
    let remaining = colours.length;
    let empty = 0;
    for (let i = 0; i < N; i++) if (grid[i] === 0) empty++;

    const deadline = Date.now() + timeLimit;
    let ticks = 0;
    let timedOut = false;
    const region = new Int32Array(N);
    const stack = new Int32Array(N);
    const nb = new Int32Array(4);

    function neighbours(p) {
      const r = (p / W) | 0, c = p % W;
      let n = 0;
      if (r > 0) nb[n++] = p - W;
      if (c < W - 1) nb[n++] = p + 1;
      if (r < H - 1) nb[n++] = p + W;
      if (c > 0) nb[n++] = p - 1;
      return n;
    }

    function isOpenEnd(p) {
      const k = grid[p];
      return k > 0 && !done[k] && (p === head[k] || p === target[k]);
    }

    // Reject positions that can no longer be completed.
    function viable() {
      region.fill(0);
      let regions = 0;
      for (let s = 0; s < N; s++) {
        if (grid[s] !== 0 || region[s]) continue;
        regions++;
        let top = 0;
        stack[top++] = s;
        region[s] = regions;
        while (top) {
          const p = stack[--top];
          const n = neighbours(p);
          let exits = 0;
          for (let i = 0; i < n; i++) {
            const q = nb[i];
            if (grid[q] === 0) {
              exits++;
              if (!region[q]) { region[q] = regions; stack[top++] = q; }
            } else if (isOpenEnd(q)) exits++;
          }
          // When every square must be used, a square with one way in is a dead end.
          if (pass.fill && exits < 2) return false;
        }
      }
      const used = pass.fill ? new Uint8Array(regions + 1) : null;
      for (const k of colours) {
        if (done[k]) continue;
        const hs = new Set();
        let n = neighbours(head[k]);
        let adjacent = false;
        for (let i = 0; i < n; i++) {
          if (nb[i] === target[k]) adjacent = true;
          else if (grid[nb[i]] === 0) hs.add(region[nb[i]]);
        }
        let reachable = adjacent;
        n = neighbours(target[k]);
        for (let i = 0; i < n; i++) {
          if (grid[nb[i]] === 0 && hs.has(region[nb[i]])) {
            reachable = true;
            if (used) used[region[nb[i]]] = 1;
          }
        }
        if (!reachable) return false;
      }
      if (used) for (let g = 1; g <= regions; g++) if (!used[g]) return false;
      return true;
    }

    // Would stepping colour k onto p put it beside an earlier part of its own path?
    function doublesBack(k, p, from) {
      const n = neighbours(p);
      for (let i = 0; i < n; i++) {
        const q = nb[i];
        if (q !== from && q !== target[k] && grid[q] === k) return true;
      }
      return false;
    }

    function search() {
      if ((++ticks & 255) === 0 && Date.now() > deadline) { timedOut = true; return false; }
      if (remaining === 0) return !pass.fill || empty === 0;

      // Extend the most constrained colour.
      let best = -1, bestMoves = null;
      for (const k of colours) {
        if (done[k]) continue;
        const moves = [];
        const n = neighbours(head[k]);
        let canFinish = false;
        for (let i = 0; i < n; i++) {
          const q = nb[i];
          if (q === target[k]) canFinish = true;
          else if (grid[q] === 0) moves.push(q);
        }
        if (canFinish) {
          // Finishing is always right when squares may be left empty.
          if (!pass.fill) { best = k; bestMoves = [target[k]]; break; }
          moves.unshift(target[k]);
        }
        if (!moves.length) return false;
        if (best < 0 || moves.length < bestMoves.length) { best = k; bestMoves = moves; }
      }

      const k = best;
      const from = head[k];
      for (const p of bestMoves) {
        if (p === target[k]) {
          done[k] = true; remaining--;
          paths[k].push(p);
          if (viable() && search()) return true;
          paths[k].pop();
          done[k] = false; remaining++;
        } else {
          if (pass.tidy && doublesBack(k, p, from)) continue;
          grid[p] = k; empty--; head[k] = p;
          paths[k].push(p);
          if (viable() && search()) return true;
          paths[k].pop();
          grid[p] = 0; empty++; head[k] = from;
        }
        if (timedOut) return false;
      }
      return false;
    }

    if (viable() && search()) {
      const out = {};
      for (const k of colours) out[k] = paths[k].map((p) => [(p / W) | 0, p % W]);
      return { ok: true, paths: out, filled: empty === 0, tidy: pass.tidy };
    }
    return { ok: false, timedOut };
  }

  const api = { solve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TBFlow = api;
})(typeof self !== 'undefined' ? self : this);
