// Obrázky skříně v panelu R7 A: pohled zepředu z rozložení přihrádek jádra (laidSpaces – stejné obdélníky
// jako v kresbě editoru) a axonometrie kvádru skříně. Nic se nekreslí ručně: rozměry a dělení jsou ze skříně.
import { laidSpaces, type Cabinet } from '@bim-light/core';
import { marks } from '../cabinet-editor/TemplatePick.tsx';

const PAD = 6;

/** Rozměry pohledu zepředu: šířka a výška korpusu (bez korpusu z obalu dílců). */
function size(c: Cabinet) {
  return { w: c.corpus?.width ?? 600, h: c.corpus?.height ?? 900, plinth: c.corpus?.plinth ?? 0 };
}

/**
 * Skříň zepředu. `mode` front = značky čel (dvířka, zásuvky), in = vnitřek (police, tyč). Klik na přihrádku
 * zavolá `pick` s jejím pořadím (stejné pořadí jako `leavesOf`). Vybraná přihrádka má podklad zvýraznění.
 */
export function FrontPic(p: {
  c: Cabinet;
  mode: 'front' | 'in';
  sel: number;
  pick: (i: number) => void;
  width?: number;
  height?: number;
}) {
  const { w, h, plinth } = size(p.c);
  const W = p.width ?? 240;
  const H = p.height ?? 160;
  const k = Math.min((W - 2 * PAD) / w, (H - 2 * PAD) / h);
  const ox = (W - w * k) / 2;
  const oy = (H - h * k) / 2;
  const y = (z: number) => oy + (h - z) * k;
  const lay = laidSpaces(p.c);
  const bar = (r: { x0: number; x1: number; z0: number; z1: number }) =>
    `M${ox + r.x0 * k} ${y(r.z1)}H${ox + r.x1 * k}V${y(r.z0)}H${ox + r.x0 * k}Z`;
  return (
    <svg class="cp-pic" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Skříň zepředu">
      <rect class="cp-body" x={ox} y={oy} width={w * k} height={(h - plinth) * k} />
      {plinth > 0 && <rect class="cp-plinth" x={ox} y={y(plinth)} width={w * k} height={plinth * k} />}
      {lay.spaces.map((sp, i) => {
        const r = sp.rect;
        const sel = i === p.sel && lay.spaces.length > 1;
        const inside = p.mode === 'in' ? shelfLines(sp.panel, r, k, ox, y) : [];
        const shifted = marks(r, sp.panel, (z) => y(z) - oy, k).join('');
        return (
          <g key={sp.path.join('.')} class={`cp-space${sel ? ' sel' : ''}`} onClick={() => p.pick(i)}>
            <title>{`Přihrádka ${i + 1}`}</title>
            <rect x={ox + r.x0 * k} y={y(r.z1)} width={(r.x1 - r.x0) * k} height={(r.z1 - r.z0) * k} />
            {p.mode === 'front' ? (
              <path class="cp-mark" transform={`translate(${ox} ${oy})`} d={shifted} />
            ) : (
              <path class="cp-mark" d={inside.join('')} />
            )}
          </g>
        );
      })}
      <path class="cp-bars" d={lay.bars.map((b) => bar(b.rect)).join('')} />
    </svg>
  );
}

/** Police rozložené v přihrádce a šatní tyč pod horní deskou (obrázek Vnitřek). */
function shelfLines(
  sp: { shelves: number; front: string; rails?: readonly unknown[]; drawers?: number },
  r: { x0: number; x1: number; z0: number; z1: number },
  k: number,
  ox: number,
  y: (z: number) => number,
): string[] {
  const [x0, x1] = [ox + r.x0 * k, ox + r.x1 * k];
  if (sp.front === 'drawers') {
    const n = sp.drawers ?? 3;
    return Array.from({ length: n - 1 }, (_, i) => `M${x0} ${y(r.z0 + ((r.z1 - r.z0) * (i + 1)) / n)}H${x1}`);
  }
  const out = Array.from({ length: sp.shelves }, (_, i) => {
    const z = r.z0 + ((r.z1 - r.z0) * (i + 1)) / (sp.shelves + 1);
    return `M${x0} ${y(z)}H${x1}`;
  });
  if (sp.rails?.length) {
    const yr = y(r.z1) + 6;
    out.push(`M${x0 + 3} ${yr}H${x1 - 3}`, `M${x0 + 3} ${yr - 3}V${yr}`, `M${x1 - 3} ${yr - 3}V${yr}`);
  }
  return out;
}

/** Axonometrie kvádru skříně s kótami šířky, výšky a hloubky (skupina Rozměry). */
export function AxonPic({ c, width = 240, height = 170 }: { c: Cabinet; width?: number; height?: number }) {
  const { w, h, plinth } = size(c);
  const d = c.corpus?.depth ?? 500;
  // Šikmá hloubka: 30° nahoru doprava, poloviční zkrácení (kabinetní promítání jako v Archicadu).
  const [dx, dz] = [Math.cos(Math.PI / 6) * 0.5, Math.sin(Math.PI / 6) * 0.5];
  const ew = w + d * dx;
  const eh = h + d * dz;
  const k = Math.min((width - 46) / ew, (height - 34) / eh);
  const ox = 30;
  const oy = height - 22;
  const X = (x: number, t = 0) => ox + (x + t * dx) * k;
  const Y = (z: number, t = 0) => oy - (z + t * dz) * k;
  const P = (x: number, z: number, t = 0) => `${X(x, t)} ${Y(z, t)}`;
  const front = `M${P(0, plinth)}L${P(w, plinth)}L${P(w, h)}L${P(0, h)}Z`;
  const top = `M${P(0, h)}L${P(w, h)}L${P(w, h, d)}L${P(0, h, d)}Z`;
  const side = `M${P(w, plinth)}L${P(w, plinth, d)}L${P(w, h, d)}L${P(w, h)}Z`;
  const base = plinth > 0 ? `M${P(0, 0)}L${P(w, 0)}L${P(w, plinth)}L${P(0, plinth)}Z` : '';
  return (
    <svg
      class="cp-pic"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Skříň v axonometrii"
    >
      <path class="cp-face-top" d={top} />
      <path class="cp-face-side" d={side} />
      <path class="cp-body" d={front} />
      {base && <path class="cp-plinth" d={base} />}
      <text class="cp-dim" x={X(w / 2)} y={Y(0) + 14} text-anchor="middle">
        {w}
      </text>
      <text class="cp-dim" x={X(0) - 4} y={Y(h / 2)} text-anchor="end">
        {h}
      </text>
      <text class="cp-dim" x={X(w, d / 2) + 6} y={Y(h, d / 2) - 4}>
        {d}
      </text>
    </svg>
  );
}
