# ToyPuzzle

A 3D Rubik's Cube for one player, in the browser. Scramble it, then race the clock to solve it. The cube is locked until you scramble it, and the timer starts on your first turn.

Open `index.html` to play. There's nothing to install or build.

- Drag a sticker to turn a layer, or drag the background to look around.
- The keys U, D, L, R, F and B turn the faces. M, E and S turn the middle slices, and X, Y and Z turn the whole cube. Hold Shift to go the other way.

## On BoredSquad

[BoredSquad](https://github.com/jem91994/boredsquad) serves this folder itself, so nothing here needs starting. Keep the folder next to BoredSquad's and call it `ToyPuzzle`.

Opened from there by someone who's logged in, the game shows their best time and sends new ones to the leaderboard. The site picks the scramble and replays the turns to check that they solve it, using `cube.js` in BoredSquad.

The timer keeps going if you close the page in the middle of a solve.

## Files

- `game.js` is the cube.
- `site.js` sends times to BoredSquad.
- `vendor` holds three.js, which draws it, and `fonts` holds Rubik. Their licences are in `licenses`.
