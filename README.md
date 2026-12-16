# Talebound puzzle solver

Browser solvers for three puzzles from Talebound, the side game in World of
Warcraft. Enter the puzzle you see in game and the page works out the answer.

**Use it: <https://kenhia.github.io/tb-solver/>**

| Puzzle | Page | What you enter | What you get |
| --- | --- | --- | --- |
| Piece fitting | [index.html](index.html) | The shape of the grid (drag to paint it) and how many of each four-square piece you have | Where every piece goes |
| Flower paths | [flow.html](flow.html) | The two squares of each matching flower | A path joining each pair, moving only up, down, left and right |
| Pipes | [pipes.html](pipes.html) | The piece in each square (straight, tee, curve or cross) and where water enters and leaves | Which way to turn each piece so nothing leaks |

Each page keeps your last puzzle in the browser, so a reload does not lose it.
Nothing is sent anywhere: the pages are plain HTML and JavaScript with no
server and no dependencies.

## Pipes: entering a puzzle quickly

Click a square or move with the arrow keys, then type the piece. The selection
moves to the next square by itself.

| Key | Does |
| --- | --- |
| `1` or `S` | Straight |
| `2` or `T` | Tee |
| `3` or `C` | Curve |
| `4` or `X` | Cross |
| `Space` or `0` | Leave the square empty |
| `Backspace` | Step back and clear |
| `R` | Turn the selected piece |
| `Enter` | Solve |

The yellow marks on the border are the openings. Click a border dot to add one
or a mark to remove it. Pieces the water does not need are shown faint in the
answer. The **Sample** button loads a real 7 by 9 puzzle to try.

## Running it yourself

Open `index.html` in a browser. There is nothing to build.

The solvers have tests that run under Node:

```sh
npm test
```

## Files

| File | What it is |
| --- | --- |
| `index.html`, `solver.js`, `test.js` | Piece fitting: page, solver, tests |
| `flow.html`, `flow-solver.js`, `flow-test.js` | Flower paths: page, solver, tests |
| `pipes.html`, `pipe-solver.js`, `pipe-test.js` | Pipes: page, solver, tests |

## License

[MIT](LICENSE). This is a fan-made helper. It is not affiliated with or
endorsed by Blizzard Entertainment; World of Warcraft is their trademark.
