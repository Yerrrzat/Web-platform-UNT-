import { ASSEMBLED_AT, buildPieces, CENTER, landsAt, RADIUS, TIMING, type Piece } from "./pieces";

/** Canvas drawing of the intro (Intro mock-up): the jigsaw globe comes together and opens into a tunnel of code. */

const SPRITE = 150; // side of a piece picture in globe units: the piece, its knobs and the glow
const TUNNEL_IN = 0.9; // seconds for the tunnel to fill the screen
const CODE = ["0", "1", "0", "1", "0", "1", "01", "10", "{ }", "</>", "if", "for", "def", "0x1F", "==", "++", "();", "[ ]", "#", "&&", "||", "print()", "int", "bin", "∑", "λ", "≠", "≤", "=>", "1010", "0110", "while", "%", "//"];
const LAND = [
  "M120 150C140 120 185 118 200 140C215 160 195 185 175 195C160 205 150 230 130 225C110 215 100 180 120 150Z",
  "M230 120C255 110 285 125 290 150C295 170 275 175 262 168C250 162 238 172 232 160C226 148 222 128 230 120Z",
  "M215 220C240 210 270 225 275 250C280 280 255 300 238 292C222 285 228 262 214 250C205 240 205 226 215 220Z",
  "M110 255C125 248 145 258 148 272C150 285 135 292 122 286C110 280 102 264 110 255Z",
];

type Ctx = CanvasRenderingContext2D;
type Shape = Piece & { shape: Path2D; home: HTMLCanvasElement; away: HTMLCanvasElement };

function canvasOf(size: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = c.height = Math.max(1, Math.ceil(size));
  return [c, c.getContext("2d")!];
}

/** The picture on the globe: sea, grid lines, land and printed-circuit tracks. */
function globePicture(size: number): HTMLCanvasElement {
  const [canvas, g] = canvasOf(size);
  g.scale(size / 300, size / 300);
  g.translate(-50, -50);
  const sea = g.createRadialGradient(150, 140, 10, 200, 200, 160);
  sea.addColorStop(0, "#7cc4ff");
  sea.addColorStop(0.5, "#2456d6");
  sea.addColorStop(1, "#0a1a5c");
  g.fillStyle = sea;
  g.fillRect(50, 50, 300, 300);

  g.strokeStyle = "rgba(170,220,255,.3)";
  g.lineWidth = 1.2;
  for (const [rx, ry] of [[150, 45], [150, 95], [50, 150], [105, 150], [150, 0.1], [0.1, 150]]) {
    g.beginPath();
    g.ellipse(CENTER, CENTER, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
  }

  g.fillStyle = "rgba(140,230,255,.3)";
  g.strokeStyle = "rgba(170,240,255,.7)";
  g.lineWidth = 1.4;
  for (const d of LAND) {
    const land = new Path2D(d);
    g.fill(land);
    g.stroke(land);
  }

  let seed = 3;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  g.strokeStyle = "rgba(190,235,255,.45)";
  g.fillStyle = "rgba(190,235,255,.6)";
  g.lineWidth = 1;
  for (let i = 0; i < 70; i++) {
    let x = 60 + rnd() * 280;
    let y = 60 + rnd() * 280;
    g.beginPath();
    g.moveTo(x, y);
    const length = 6 + rnd() * 18;
    if (rnd() < 0.5) x += length;
    else y += length;
    g.lineTo(x, y);
    x += 5;
    y += rnd() < 0.5 ? 5 : -5;
    g.lineTo(x, y);
    g.stroke();
    g.beginPath();
    g.arc(x, y, 1.6, 0, Math.PI * 2);
    g.fill();
  }
  return canvas;
}

export type Scene = { resize: () => void; frame: (t: number) => void };

/** Returns null when the browser cannot draw on a canvas. */
export function createScene(canvas: HTMLCanvasElement): Scene | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const x: Ctx = context;
  const rim = new Path2D(`M350 200A150 150 0 1 1 50 200A150 150 0 1 1 350 200Z`);
  const pieces = buildPieces();
  let shapes: Shape[] = [];
  let W = 1;
  let H = 1;
  let d = 1; // device pixels per CSS pixel
  let u = 1; // device pixels per globe unit
  let last = 0;

  const stars = Array.from({ length: 200 }, () => ({ x: Math.random(), y: Math.random() * 0.82, r: Math.random() * 1.4 + 0.3, phase: Math.random() * 6 }));
  const glyphs = Array.from({ length: 700 }, () => ({
    a: (Math.floor(Math.random() * 72) / 72) * Math.PI * 2,
    z: Math.random() * 0.95 + 0.05,
    text: CODE[Math.floor(Math.random() * CODE.length)],
    hue: 200 + Math.round(Math.random() * 60),
  }));

  /** Glow is slow to draw, so every piece is drawn once per size and then only moved around. */
  function sprite(p: Piece, shape: Path2D, picture: HTMLCanvasElement, home: boolean): HTMLCanvasElement {
    const size = SPRITE * u;
    const [c, g] = canvasOf(size);
    const line = (px: number) => (px * d) / u;
    const color = p.pink ? "rgba(230,130,255," : "rgba(140,220,255,";
    g.translate(c.width / 2, c.height / 2);
    g.scale(u, u);
    g.translate(-p.cx, -p.cy);

    g.save();
    g.clip(shape);
    g.clip(rim);
    g.drawImage(picture, 50, 50, 300, 300);
    if (!home) {
      g.fillStyle = "rgba(160,210,255,.1)";
      g.fillRect(40, 40, 320, 320);
    }
    g.lineWidth = line(7);
    g.strokeStyle = "rgba(4,14,40,.85)";
    g.stroke(shape);
    g.stroke(rim);
    g.restore();

    g.shadowColor = `${color}1)`;
    g.shadowBlur = (home ? 8 : 16) * d;
    g.save();
    g.clip(rim);
    g.strokeStyle = `${color}${home ? ".75" : "1"})`;
    g.lineWidth = line(home ? 1.6 : 2.6);
    g.stroke(shape);
    g.restore();
    g.save();
    g.clip(shape);
    g.strokeStyle = `${color}1)`;
    g.lineWidth = line(home ? 2 : 2.6);
    g.stroke(rim);
    g.restore();
    return c;
  }

  function resize() {
    d = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.width = Math.max(1, Math.round(canvas.clientWidth * d));
    H = canvas.height = Math.max(1, Math.round(canvas.clientHeight * d));
    u = Math.min(W * 0.3, H * 0.27) / RADIUS;
    const picture = globePicture(Math.min(1024, Math.max(256, 300 * u)));
    shapes = pieces.map((p) => {
      const shape = new Path2D(p.path);
      return { ...p, shape, home: sprite(p, shape, picture, true), away: p.fly < 0 ? picture : sprite(p, shape, picture, false) };
    });
  }

  function drawAway(p: Shape, px: number, py: number, scale: number, turn: number, tilt: number) {
    x.save();
    x.translate(px, py);
    x.rotate(turn);
    x.scale(scale, scale * tilt);
    x.save(); // the thickness of the slab
    x.scale(u, u);
    x.translate(-p.cx, -p.cy + 7 / tilt);
    x.clip(p.shape);
    x.clip(rim);
    x.fillStyle = "#0b1e57";
    x.fillRect(40, 40, 320, 320);
    x.restore();
    x.drawImage(p.away, -p.away.width / 2, -p.away.height / 2);
    x.restore();
  }

  function drawPlatform(t: number, alpha: number, gx: number, gy: number, gr: number) {
    for (const s of stars) {
      x.fillStyle = `rgba(200,225,255,${(alpha * (0.4 + 0.4 * Math.sin(t * 2 + s.phase))).toFixed(3)})`;
      x.beginPath();
      x.arc(s.x * W, s.y * H, s.r * d, 0, Math.PI * 2);
      x.fill();
    }
    const py = H * 0.86;
    const base = Math.min(W * 0.4, 560 * d);
    x.lineWidth = 2 * d;
    for (let k = 0; k < 6; k++) {
      const r = base * (0.2 + k * 0.16);
      x.strokeStyle = `${k === 2 ? "rgba(210,110,255," : "rgba(90,190,255,"}${(alpha * (0.8 - k * 0.1)).toFixed(3)})`;
      x.setLineDash(k % 2 ? [14 * d, 10 * d] : []);
      x.lineDashOffset = -t * 30 * d;
      x.beginPath();
      x.ellipse(W / 2, py, r, r * 0.17, 0, 0, Math.PI * 2);
      x.stroke();
    }
    x.setLineDash([]);
    const beam = x.createLinearGradient(0, gy + gr, 0, py);
    beam.addColorStop(0, "rgba(90,190,255,0)");
    beam.addColorStop(1, `rgba(90,190,255,${0.22 * alpha})`);
    x.fillStyle = beam;
    x.beginPath();
    x.moveTo(gx - gr * 0.4, gy + gr);
    x.lineTo(gx + gr * 0.4, gy + gr);
    x.lineTo(gx + base * 0.2, py);
    x.lineTo(gx - base * 0.2, py);
    x.fill();
  }

  function drawGlobe(t: number, gx: number, gy: number) {
    const after = Math.max(0, t - ASSEMBLED_AT);
    const zoom = 1 + after * 0.5;
    x.save();
    x.globalAlpha = Math.max(0, 1 - after / 0.9);
    x.translate(gx, gy);
    x.scale(zoom, zoom);
    x.save();
    x.scale(u, u);
    x.translate(-CENTER, -CENTER);
    x.shadowColor = "rgba(80,170,255,.8)";
    x.shadowBlur = (after > 0 ? 60 : 30) * d;
    x.strokeStyle = "rgba(120,200,255,.5)";
    x.lineWidth = (2 * d) / u;
    x.setLineDash([6, 8]);
    x.stroke(rim);
    x.restore();
    for (const p of shapes) {
      if (p.fly >= 0 && t < landsAt(p.fly)) continue;
      x.drawImage(p.home, (p.cx - CENTER) * u - p.home.width / 2, (p.cy - CENTER) * u - p.home.height / 2);
    }
    x.restore();
  }

  function drawFlying(t: number, gx: number, gy: number, gr: number) {
    for (const p of shapes) {
      if (p.fly < 0) continue;
      const k = (t - landsAt(p.fly) + TIMING.flight) / TIMING.flight;
      const hx = gx + (p.cx - CENTER) * u;
      const hy = gy + (p.cy - CENTER) * u;
      if (k >= 1) {
        const flash = (t - landsAt(p.fly)) / 0.6;
        if (flash < 1) {
          x.strokeStyle = `rgba(190,235,255,${(1 - flash).toFixed(3)})`;
          x.lineWidth = 3 * d;
          x.beginPath();
          x.arc(hx, hy, (30 + flash * 60) * u, 0, Math.PI * 2);
          x.stroke();
        }
        continue;
      }
      const edgeX = Math.min(60 * d, W * 0.12);
      const sx = Math.min(W - edgeX, Math.max(edgeX, gx + Math.cos(p.angle) * gr * p.distance));
      const sy = Math.min(H * 0.8, Math.max(70 * d, gy + Math.sin(p.angle) * gr * p.distance * 0.85)) + Math.sin(t * 1.3 + p.phase) * 8 * d;
      const sway = p.turn + Math.sin(t * 0.8 + p.phase) * 0.12;
      if (k <= 0) {
        drawAway(p, sx, sy, 0.9, sway, p.tilt);
        continue;
      }
      const q = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const mx = (sx + hx) / 2 + (sy - hy) * 0.25;
      const my = Math.min(sy, hy) - gr * 0.5;
      const at = (v: number): [number, number] => [
        (1 - v) * (1 - v) * sx + 2 * (1 - v) * v * mx + v * v * hx,
        (1 - v) * (1 - v) * sy + 2 * (1 - v) * v * my + v * v * hy,
      ];
      x.strokeStyle = p.pink ? "rgba(230,130,255,.35)" : "rgba(140,220,255,.35)";
      x.lineWidth = 3 * d;
      x.beginPath();
      for (let i = 0; i <= 12; i++) x.lineTo(...at(Math.max(0, q - i * 0.02)));
      x.stroke();
      const [bx, by] = at(q);
      drawAway(p, bx, by, 0.9 + 0.1 * q, sway * (1 - q), p.tilt + (1 - p.tilt) * q);
    }
  }

  function drawTunnel(t: number, dt: number, open: number, gx: number, gy: number, gr: number) {
    const reach = gr + (Math.hypot(W, H) - gr) * open;
    const R = Math.max(W, H) * 0.06;
    x.save();
    x.beginPath();
    x.arc(gx, gy, reach, 0, Math.PI * 2);
    x.clip();
    x.globalCompositeOperation = "lighter";
    x.textAlign = "center";
    x.textBaseline = "middle";
    for (const g of glyphs) {
      g.z -= dt * (0.08 + 0.12 * open);
      if (g.z < 0.04) g.z = 1;
      const r = (R / g.z) * (1 + 0.09 * Math.sin(g.a * 3 + t * 0.5 + g.z * 6));
      if (r > reach * 1.05) continue;
      const angle = g.a + t * 0.28 + 0.18 / g.z;
      const near = Math.min(1, 0.08 / g.z);
      const size = Math.max(5, Math.min(26, 5.6 / g.z));
      x.font = `700 ${Math.round(size * d)}px monospace`;
      x.fillStyle = `hsla(${g.hue},95%,${Math.round(55 + 35 * near)}%,${(Math.min(1, (1 - g.z) * 1.4) * (0.35 + 0.65 * near) * open).toFixed(3)})`;
      x.fillText(g.text, gx + Math.cos(angle) * r, gy + Math.sin(angle) * r);
    }
    x.restore();
  }

  function frame(t: number) {
    const dt = Math.min(0.05, Math.max(0, t - last));
    last = t;
    const p = Math.min(1, Math.max(0, (t - ASSEMBLED_AT) / TUNNEL_IN));
    const open = p * p * (3 - 2 * p);
    const gx = W / 2;
    const gy = H * 0.44;
    const gr = RADIUS * u;
    x.fillStyle = open > 0.02 ? "rgba(2,8,20,.3)" : "#020814"; // the tunnel leaves light trails
    x.fillRect(0, 0, W, H);
    if (open < 0.99) {
      drawPlatform(t, 1 - open, gx, gy, gr);
      drawGlobe(t, gx, gy);
      drawFlying(t, gx, gy, gr);
    }
    if (open > 0.01) drawTunnel(t, dt, open, gx, gy, gr);
  }

  resize();
  return { resize, frame };
}
