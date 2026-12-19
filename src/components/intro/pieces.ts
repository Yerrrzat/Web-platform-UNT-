/** Jigsaw globe of the intro (Intro mock-up by Ulnur Niyetbay). Globe space: centre 200,200, radius 150. */

export const CENTER = 200;
export const RADIUS = 150;
const GRID = 5;
const CELL = 60;
const ORIGIN = 50;

export type Piece = {
  /** SVG path of the piece outline */
  path: string;
  cx: number;
  cy: number;
  pink: boolean;
  /** order of arrival, -1 = in place from the start */
  fly: number;
  /** where the piece waits: direction and distance from the globe, turn, tilt, phase of the floating */
  angle: number;
  distance: number;
  turn: number;
  tilt: number;
  phase: number;
};

/** Pieces that fly in; the others are already in the globe. */
export const FLYING = 10;

/** Seconds. The mock-up takes 13 s; here the pieces overlap so that the globe is ready in about 3.5 s. */
export const TIMING = { start: 0.3, gap: 0.22, flight: 1.1, tunnel: 1.3, fade: 0.6 };
export const ASSEMBLED_AT = TIMING.start + (FLYING - 1) * TIMING.gap + TIMING.flight;
export const LEAVE_AT = ASSEMBLED_AT + TIMING.tunnel;

/** Moment when a flying piece reaches its place. */
export const landsAt = (fly: number) => TIMING.start + fly * TIMING.gap + TIMING.flight;

export function placedCount(t: number): number {
  let n = 0;
  for (let j = 0; j < FLYING; j++) if (t >= landsAt(j)) n++;
  return n;
}

/** One side of a piece: straight at the rim, otherwise the classic knob outwards (1) or inwards (-1). */
function edge(x0: number, y0: number, x1: number, y1: number, side: number): string {
  if (!side) return `L${x1} ${y1}`;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const p = (t: number, n: number) => `${(x0 + dx * t + dy * side * n).toFixed(1)} ${(y0 + dy * t - dx * side * n).toFixed(1)}`;
  return (
    `L${p(0.36, 0)}C${p(0.42, 0)} ${p(0.4, 0.1)} ${p(0.36, 0.14)}C${p(0.3, 0.22)} ${p(0.38, 0.31)} ${p(0.5, 0.31)}` +
    `C${p(0.62, 0.31)} ${p(0.7, 0.22)} ${p(0.64, 0.14)}C${p(0.6, 0.1)} ${p(0.58, 0)} ${p(0.64, 0)}L${x1} ${y1}`
  );
}

/** Same pieces on every visit: the generator is seeded. */
export function buildPieces(): Piece[] {
  let seed = 12;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const sides = (rows: number, cols: number) =>
    Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rnd() < 0.5 ? 1 : -1)));
  const horizontal = sides(GRID + 1, GRID);
  const vertical = sides(GRID, GRID + 1);

  const pieces: Piece[] = [];
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const x = ORIGIN + c * CELL;
      const y = ORIGIN + r * CELL;
      // corner cells that do not reach the globe are left out
      const nx = Math.min(Math.max(CENTER, x), x + CELL);
      const ny = Math.min(Math.max(CENTER, y), y + CELL);
      if (Math.hypot(nx - CENTER, ny - CENTER) > RADIUS - 4) continue;
      const top = r ? horizontal[r][c] : 0;
      const bottom = r < GRID - 1 ? -horizontal[r + 1][c] : 0;
      const right = c < GRID - 1 ? vertical[r][c + 1] : 0;
      const left = c ? -vertical[r][c] : 0;
      pieces.push({
        path:
          `M${x} ${y}` +
          edge(x, y, x + CELL, y, top) +
          edge(x + CELL, y, x + CELL, y + CELL, right) +
          edge(x + CELL, y + CELL, x, y + CELL, bottom) +
          edge(x, y + CELL, x, y, left) +
          "Z",
        cx: x + CELL / 2,
        cy: y + CELL / 2,
        pink: rnd() < 0.25,
        fly: -1,
        angle: 0,
        distance: 0,
        turn: 0,
        tilt: 1,
        phase: 0,
      });
    }
  }

  // the missing pieces are mostly on the right, like a half-built globe, and arrive in mixed order
  const byRight = pieces.map((p) => ({ p, key: p.cx + rnd() * 70 })).sort((a, b) => b.key - a.key);
  const flying = byRight
    .slice(0, FLYING)
    .map(({ p }) => ({ p, key: rnd() }))
    .sort((a, b) => a.key - b.key);
  flying.forEach(({ p }, j) => {
    p.fly = j;
    p.angle = j % 3 === 2 ? Math.PI + 0.9 - (j / FLYING) * 1.6 : -1.1 + (j / FLYING) * 2.3;
    p.distance = 1.65 + rnd() * 0.6;
    p.turn = (rnd() - 0.5) * 1.6;
    p.tilt = 0.45 + rnd() * 0.3;
    p.phase = rnd() * 6;
  });
  return pieces;
}
