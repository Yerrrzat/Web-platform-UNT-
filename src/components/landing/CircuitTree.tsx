import { BRANCHES, LEGS, NODES, RINGS, SIGNALS } from "./tree-data";

/** Mock-up colours, darkest first: classes tc0..tc5 let the dark theme recolour them (globals.css). */
const PALETTE = ["#0F2A4A", "#183D6A", "#275A9A", "#2F6AB4", "#387ED4", "#3F8BEA"];
const tone = (stroke: string) => `tc${PALETTE.indexOf(stroke)}`;

/**
 * Growing circuit tree (Home mock-up): branches draw in, nodes pop, signals run, the crown sways.
 * Pure CSS animation; with prefers-reduced-motion the finished tree is shown at once.
 */
export function CircuitTree({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 600 560" width="100%" height="100%" role="img" aria-label={label} className="circuit-tree">
      <g className="t-sway">
        {BRANCHES.map(([d, stroke, width, delay], i) => (
          <path
            key={`b${i}`}
            className={`t-br ${tone(stroke)}`}
            pathLength={1}
            d={d}
            stroke={stroke}
            strokeWidth={width}
            fill="none"
            strokeLinecap="square"
            strokeLinejoin="miter"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
        {SIGNALS.map(([d, width, delay], i) => (
          <path
            key={`s${i}`}
            className="t-sig"
            pathLength={1}
            d={d}
            stroke="#9fe3ff"
            strokeWidth={width}
            fill="none"
            strokeLinecap="round"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
        {NODES.map(([cx, cy, r, stroke, width, delay], i) => (
          <circle
            key={`n${i}`}
            className={`t-nd ${tone(stroke)}`}
            cx={cx}
            cy={cy}
            r={r}
            fill="#f6f9fd"
            stroke={stroke}
            strokeWidth={width}
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
        {RINGS.map(([cx, cy, r, delay], i) => (
          <circle
            key={`r${i}`}
            className="t-ring"
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#2f6fe4"
            strokeWidth={2}
            strokeDasharray="4 5"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
      </g>
      {LEGS.map(([x, y]) => (
        <rect key={x} className="t-leg" x={x} y={y} width={8} height={24} rx={1.5} fill="#0f2a4a" />
      ))}
    </svg>
  );
}
