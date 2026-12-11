// Talebound grid puzzle solver: exact cover of a drawn grid with tetrominoes.
// Pieces may be rotated but never flipped, so mirrored shapes (L/J, S/Z) are
// separate piece types.
(function (root) {
  'use strict';

  // Each shape is a list of [row, col] blocks.
  const SHAPES = {
    I: [[0, 0], [1, 0], [2, 0], [3, 0]],
    O: [[0, 0], [0, 1], [1, 0], [1, 1]],
    T: [[0, 0], [0, 1], [0, 2], [1, 1]],
    L: [[0, 0], [1, 0], [2, 0], [2, 1]],
    J: [[0, 1], [1, 1], [2, 1], [2, 0]],
    S: [[0, 1], [0, 2], [1, 0], [1, 1]],
    Z: [[0, 0], [0, 1], [1, 1], [1, 2]],
  };
  const ORDER = ['I', 'O', 'T', 'L', 'J', 'S', 'Z'];

  // All distinct rotations, each normalised so its first block in reading
  // order (top row, then leftmost) sits at [0, 0].
  function orientations(shape) {
    const seen = new Map();
    let s = shape;
    for (let i = 0; i < 4; i++) {
      s = s.map(([r, c]) => [c, -r]);
      const sorted = s.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const [r0, c0] = sorted[0];
      const norm = sorted.map(([r, c]) => [r - r0, c - c0]);
      seen.set(JSON.stringify(norm), norm);
    }
    return [...seen.values()];
  }
  const ORIENTS = {};
  for (const k of ORDER) ORIENTS[k] = orientations(SHAPES[k]);

  // cells: array of rows, each an array of booleans (true = part of the grid).
  // counts: {I: n, O: n, ...}.
  // Returns {ok: true, grid, pieces} or {ok: false, reason}.
  //   grid[r][c] = piece index (0-based) or -1; pieces[i] = {type, blocks}.
  function solve(cells, counts, opts) {
    const timeLimit = (opts && opts.timeLimitMs) || 8000;
    const H = cells.length;
    const W = H ? cells[0].length : 0;
    const grid = cells.map((row) => row.map((on) => (on ? -1 : -2))); // -2 = not in grid
    let open = 0;
    for (const row of cells) for (const on of row) if (on) open++;
    const left = {};
    let blocks = 0;
    for (const k of ORDER) {
      left[k] = Math.max(0, counts[k] | 0);
      blocks += left[k] * 4;
    }

    if (open === 0) return { ok: false, reason: 'The grid is empty. Draw the target shape first.' };
    if (open % 4 !== 0) {
      return { ok: false, reason: `The grid has ${open} squares, which is not a multiple of 4.` };
    }
    if (blocks < open) {
      return {
        ok: false,
        reason: `The pieces cover ${blocks} squares but the grid has ${open}. Add ${(open - blocks) / 4} more piece(s).`,
      };
    }

    const pieces = [];
    const deadline = Date.now() + timeLimit;
    let ticks = 0;
    let timedOut = false;
    const mark = new Int32Array(H * W);
    let stamp = 0;

    // Every connected empty region must hold a whole number of pieces.
    function regionsOk() {
      stamp++;
      const stack = [];
      for (let r = 0; r < H; r++) {
        for (let c = 0; c < W; c++) {
          if (grid[r][c] !== -1 || mark[r * W + c] === stamp) continue;
          let size = 0;
          stack.push(r, c);
          mark[r * W + c] = stamp;
          while (stack.length) {
            const cc = stack.pop();
            const rr = stack.pop();
            size++;
            if (rr > 0 && grid[rr - 1][cc] === -1 && mark[(rr - 1) * W + cc] !== stamp) { mark[(rr - 1) * W + cc] = stamp; stack.push(rr - 1, cc); }
            if (rr < H - 1 && grid[rr + 1][cc] === -1 && mark[(rr + 1) * W + cc] !== stamp) { mark[(rr + 1) * W + cc] = stamp; stack.push(rr + 1, cc); }
            if (cc > 0 && grid[rr][cc - 1] === -1 && mark[rr * W + cc - 1] !== stamp) { mark[rr * W + cc - 1] = stamp; stack.push(rr, cc - 1); }
            if (cc < W - 1 && grid[rr][cc + 1] === -1 && mark[rr * W + cc + 1] !== stamp) { mark[rr * W + cc + 1] = stamp; stack.push(rr, cc + 1); }
          }
          if (size % 4 !== 0) return false;
        }
      }
      return true;
    }

    function search(fromR, fromC) {
      if ((++ticks & 1023) === 0 && Date.now() > deadline) { timedOut = true; return false; }
      // First empty square in reading order.
      let r = fromR, c = fromC;
      for (;;) {
        if (r >= H) return true;
        if (grid[r][c] === -1) break;
        if (++c >= W) { c = 0; r++; }
      }
      for (const k of ORDER) {
        if (!left[k]) continue;
        for (const o of ORIENTS[k]) {
          let fits = true;
          for (const [dr, dc] of o) {
            const rr = r + dr, cc = c + dc;
            if (rr < 0 || rr >= H || cc < 0 || cc >= W || grid[rr][cc] !== -1) { fits = false; break; }
          }
          if (!fits) continue;
          const id = pieces.length;
          const placed = o.map(([dr, dc]) => [r + dr, c + dc]);
          for (const [rr, cc] of placed) grid[rr][cc] = id;
          pieces.push({ type: k, blocks: placed });
          left[k]--;
          if (regionsOk() && search(r, c)) return true;
          left[k]++;
          pieces.pop();
          for (const [rr, cc] of placed) grid[rr][cc] = -1;
          if (timedOut) return false;
        }
      }
      return false;
    }

    if (search(0, 0)) {
      return { ok: true, grid: grid.map((row) => row.map((v) => (v < 0 ? -1 : v))), pieces, unused: left };
    }
    return {
      ok: false,
      reason: timedOut
        ? `No solution found within ${timeLimit / 1000} seconds. Check the grid and piece counts.`
        : 'These pieces cannot fill this grid. Check the grid shape and the piece counts.',
    };
  }

  const api = { SHAPES, ORDER, ORIENTS, solve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TBSolver = api;
})(typeof self !== 'undefined' ? self : this);
