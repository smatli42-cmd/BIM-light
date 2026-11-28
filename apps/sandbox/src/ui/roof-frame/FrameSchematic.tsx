// Schematický obrázek krovu v okně průvodce (koncepce rozhraní část 1 bod 3; vlastní kresba podle vzoru
// průvodce Archicadu): axonometrie sedlové nebo valbové střechy generovaná z nastavení – počet krokví
// z rozteče, výška kleštin, vypnuté části čárkovaně. Nastavovaná část (záložka) je zvýrazněná a má kótu.
import type { FramePart, RoofFrameSettings } from '@bim-light/core';

/** Tvar pro obrázek: délka, šířka (m), sklon, valba ano / ne, výška kleštin jako podíl výšky hřebene. */
export interface SchematicRoof {
  readonly length: number;
  readonly width: number;
  readonly slope: number;
  readonly hip: boolean;
  /** Výška osy kleštin nad ref. čárou jako podíl výšky hřebene (0–1). */
  readonly collarRatio: number;
}

type P = readonly [number, number, number];
type Seg = { a: P; b: P; part: FramePart | 'wall'; dash?: boolean };

const A = (25 * Math.PI) / 180;
const proj = ([x, y, z]: P): [number, number] => [
  x * Math.cos(A) + y * Math.sin(A) * 1.1,
  (y * Math.cos(A) - x * Math.sin(A)) * 0.45 - z,
];

function rafters(r: SchematicRoof, H: number, n: number): Seg[] {
  const { length: L, width: B } = r;
  const half = B / 2;
  const out: Seg[] = [];
  for (let i = 0; i <= n; i++) {
    const x = (L * i) / n;
    const reach = r.hip ? Math.min(half, x, L - x) : half;
    const z = (H * reach) / half;
    out.push({ a: [x, 0, 0], b: [x, reach, z], part: 'rafters' });
    out.push({ a: [x, B, 0], b: [x, B - reach, z], part: 'rafters' });
  }
  if (r.hip)
    for (let k = 1; k < 4; k++) {
      const y = (B * k) / 4;
      const reach = Math.min(y, B - y);
      const z = (H * reach) / half;
      out.push({ a: [0, y, 0], b: [reach, y, z], part: 'rafters' });
      out.push({ a: [L, y, 0], b: [L - reach, y, z], part: 'rafters' });
    }
  return out;
}

function segments(r: SchematicRoof, s: RoofFrameSettings, n: number): Seg[] {
  const { length: L, width: B } = r;
  const H = (B / 2) * Math.tan((r.slope * Math.PI) / 180);
  const x0 = r.hip ? B / 2 : 0;
  const x1 = r.hip ? L - B / 2 : L;
  const zc = s.collarKind === 'tie' ? 0 : H * r.collarRatio;
  const yc = (zc / H) * (B / 2);
  const out: Seg[] = [
    { a: [0, 0, -0.6], b: [L, 0, -0.6], part: 'wall' },
    { a: [0, 0, -0.6], b: [0, B, -0.6], part: 'wall' },
    { a: [0, 0, 0], b: [L, 0, 0], part: 'purlins', dash: !s.wallplates },
    { a: [0, B, 0], b: [L, B, 0], part: 'purlins', dash: !s.wallplates },
    { a: [x0, B / 2, H], b: [x1, B / 2, H], part: 'purlins', dash: !s.ridgePurlin },
    ...rafters(r, H, n).map((x) => ({ ...x, dash: !s.rafters })),
  ];
  if (r.hip)
    for (const [cx, cy, rx] of [
      [0, 0, x0],
      [0, B, x0],
      [L, 0, x1],
      [L, B, x1],
    ] as const)
      out.push({ a: [cx, cy, 0], b: [rx, B / 2, H], part: 'hips', dash: !s.hips });
  for (let i = 1; i < n; i++) {
    const x = (L * i) / n;
    if (r.hip && (x < B / 2 || x > L - B / 2)) continue;
    out.push({ a: [x, yc, zc], b: [x, B - yc, zc], part: 'collars', dash: !s.collars });
  }
  // Výměna: připravená (otvor ve střeše zatím není) – jen tečkovaně.
  const ox = L * 0.55;
  for (const [a, b] of [
    [ox, ox + 1],
    [ox, ox],
    [ox + 1, ox + 1],
  ] as const) {
    const y0 = B * 0.12;
    const y1 = B * 0.3;
    const z = (y: number) => (H * y) / (B / 2);
    out.push(
      a === b
        ? { a: [a, y0, z(y0)], b: [a, y1, z(y1)], part: 'trimmers', dash: true }
        : { a: [a, y1, z(y1)], b: [b, y1, z(y1)], part: 'trimmers', dash: true },
    );
  }
  return out;
}

/** Kóta u zvýrazněné části (výška kleštin, rozteč krokví). */
function dimension(r: SchematicRoof, s: RoofFrameSettings, part: FramePart, n: number) {
  const H = (r.width / 2) * Math.tan((r.slope * Math.PI) / 180);
  if (part === 'collars') {
    const zc = s.collarKind === 'tie' ? 0 : H * r.collarRatio;
    return { a: [r.length, r.width / 2, 0] as P, b: [r.length, r.width / 2, zc] as P, text: 'výška' };
  }
  if (part === 'rafters' && n > 1)
    return { a: [0, -0.6, 0] as P, b: [r.length / n, -0.6, 0] as P, text: 'rozteč' };
  return null;
}

export function FrameSchematic(p: { roof: SchematicRoof; settings: RoofFrameSettings; part: FramePart }) {
  const n = Math.max(3, Math.min(16, Math.round((p.roof.length * 1000) / Math.max(300, p.settings.spacing))));
  const segs = segments(p.roof, p.settings, n);
  const dim = dimension(p.roof, p.settings, p.part, n);
  const pts = [...segs, ...(dim ? [dim] : [])].flatMap((x) => [proj(x.a), proj(x.b)]);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const pad = 1.2;
  const box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad];
  const h = Math.max(...ys) - Math.min(...ys) + 2 * pad;
  const line = (a: P, b: P) => {
    const [x1, y1] = proj(a);
    const [x2, y2] = proj(b);
    return { x1, y1, x2, y2 };
  };
  const ordered = [...segs].sort((a, b) => Number(a.part === p.part) - Number(b.part === p.part));
  return (
    <svg
      class="frame-schematic"
      data-testid="frame-schematic"
      data-part={p.part}
      viewBox={`${box[0]} ${box[1]} ${box[2]} ${h}`}
      role="img"
      aria-label="Schéma krovu"
    >
      {ordered.map((x, i) => (
        <line
          key={i}
          {...line(x.a, x.b)}
          class={`fs-${x.part === p.part ? 'on' : x.part === 'wall' ? 'wall' : 'off'}`}
          data-part={x.part}
          stroke-dasharray={x.dash ? '0.25 0.2' : undefined}
        />
      ))}
      {dim && (
        <g class="fs-dim" data-testid="frame-schematic-dim">
          <line {...line(dim.a, dim.b)} />
          <text x={proj(dim.b)[0] + 0.3} y={(proj(dim.a)[1] + proj(dim.b)[1]) / 2}>
            {dim.text}
          </text>
        </g>
      )}
    </svg>
  );
}
