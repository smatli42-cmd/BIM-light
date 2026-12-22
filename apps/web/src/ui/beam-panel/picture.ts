// Obrázek prvku v krovu (maketa panelu trámů, část 3 a 7): scéna prvku promítnutá do SVG; velký náhled, dlaždice
// i obrázek v seznamu. Kreslí se jednou a drží se v paměti podle prvku, průřezu, sklonu a velikosti. Motiv
// v klíči není – barvy jsou proměnné CSS, takže totéž SVG platí pro světlý i tmavý motiv.
import { BEAM_ROLE_NAMES, type BeamRole } from '@bim-light/core';
import { renderSolids, type View } from '../field-picture/render-solids.ts';
import type { P2, P3 } from '../field-picture/solids.ts';
import { FLOOR, geo, type Geo } from './roof-geo.ts';
import { SCENES } from './scenes.ts';

/** Pohled: krokve shora zvenku, plná vazba příčně, vaznice podélně zevnitř, roh střechy shora. */
const VIEW: Readonly<Record<BeamRole, View>> = {
  rafter: { az: -52, el: 30 },
  wallplate: { az: -52, el: 32 },
  trimmer: { az: -42, el: 36 },
  collar: { az: 30, el: 22 },
  collarBeam: { az: 30, el: 22 },
  strut: { az: 30, el: 22 },
  beam: { az: 35, el: 28 },
  purlin: { az: 118, el: 22 },
  post: { az: 118, el: 22 },
  brace: { az: 118, el: 22 },
  hip: { az: 219, el: 36 },
  valley: { az: 229, el: 44 },
};

/** Kam se při kreslení kliká (metoda podle prvku). */
const CLICKS: Partial<Readonly<Record<BeamRole, (g: Geo) => P3[]>>> = {
  rafter: (g) => [[0, 1750, g.top(1750)]],
  wallplate: () => [[0, 120, 0]],
  post: (g) => [
    [0, g.axisY + 250, FLOOR],
    [420, g.axisY, g.purlinTop],
  ],
  brace: (g) => [
    [0, g.axisY + 70, FLOOR + 560],
    [640, g.axisY + 80, g.purlinBottom + 100],
  ],
  purlin: (g) => [
    [-1750, g.axisY, g.purlinTop],
    [1750, g.axisY, g.purlinTop],
  ],
  trimmer: (g) => [
    [800, 1000, g.top(1000)],
    [2400, 1000, g.top(1000)],
  ],
  beam: () => [
    [0, 40, 220],
    [0, 2760, 220],
  ],
};

const CIRCLE = 'text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700"';
function clickMarks(points: readonly P3[], at: (q: P3) => P2): string {
  return points
    .map((q, i) => {
      const [x, y] = at(q).map((n) => n.toFixed(1));
      return `<g class="mk"><circle cx="${x}" cy="${y}" r="8.5"/><text x="${x}" y="${y}" ${CIRCLE}>${i + 1}</text></g>`;
    })
    .join('');
}

/** Paměť hotových obrázků; po naplnění se nejstarší zahodí (psaní úhlu vyrábí nové). */
const LIMIT = 160;
const cache = new Map<string, string>();
export function remember(key: string, make: () => string): string {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const svg = make();
  if (cache.size >= LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, svg);
  return svg;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Meze, ve kterých výsek krovu dává čitelný obrázek (průřez mm, sklon střechy °). */
const drawable = (sec: P2): P2 => [clamp(sec[0], 40, 400), clamp(sec[1], 40, 400)];

export interface PictureInput {
  /** Skutečný průřez [šířka, výška]; bez něj výchozí průřez prvku. */
  readonly sec?: P2;
  /** Sklon střechy (°). */
  readonly slope?: number;
  /** Okraj kolem stavby (px). */
  readonly pad?: number;
  /** Ukázat čísla kliků. */
  readonly clicks?: boolean;
}

const input = (p: PictureInput) => ({
  slope: Math.round(clamp(p.slope ?? 40, 12, 62) * 10) / 10,
  ...(p.sec && { sec: drawable(p.sec) }),
});

/** Velký obrázek prvku v krovu. */
export function memberPicture(role: BeamRole, w: number, h: number, p: PictureInput = {}): string {
  const o = input(p);
  const key = ['velky', role, w, h, o.slope, o.sec, p.clicks, p.pad].join('|');
  return remember(key, () => {
    const marks = p.clicks ? CLICKS[role]?.(geo(o)) : undefined;
    return renderSolids(SCENES[role](o, 'a'), {
      ...VIEW[role],
      w,
      h,
      step: 420,
      ...(p.pad !== undefined && { pad: p.pad }),
      label: `${BEAM_ROLE_NAMES[role]} v krovu`,
      ...(marks && { over: (at) => clickMarks(marks, at) }),
    });
  });
}

/** Malý obrázek prvku (dlaždice, hlava, seznam) s výchozím průřezem. */
export const memberThumb = (role: BeamRole, w: number, h: number): string =>
  remember(['maly', role, w, h].join('|'), () =>
    renderSolids(SCENES[role]({}, 'a'), { ...VIEW[role], w, h, pad: 3, step: 700, cls: 'sm' }),
  );
