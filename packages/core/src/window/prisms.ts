// Díly výplně otvoru jako hranoly (katalog okna-dveře 19, 20): mnohoúhelník v rovině okna (x, z nad spodkem
// otvoru), případně s vnitřním obrysem (rám, křídlo), vytažený do hloubky v od vnějšího líce stěny. Jeden
// popis pro 3D tělesa (solids.ts) i řez oknem (section-cut.ts) – obojí tak vždy sedí. Parapety jsou pásy
// v půdorysu (sill.ts). Počítá se z modelu, nic se neukládá.
import type { Vec2 } from '../geometry/index.ts';
import { hasSash } from '../panel-grid/types.ts';
import { frameInner, frameOuter, sashInner, shapedGrid, viewedType } from './outline.ts';
import type { FillPlace } from './place.ts';

/** Co hranoly výplně potřebují: typ, zrcadlení, stavební otvor a hloubka vnějšího líce rámu. */
export type FillBody = Pick<FillPlace, 'type' | 'width' | 'height' | 'frameDepth'> & {
  readonly fill: Pick<FillPlace['fill'], 'mirror'>;
};
import { rectPolygon } from './shape.ts';

export type FillPartRole =
  | 'frame'
  | 'bar'
  | 'sash'
  | 'glass'
  | 'leaf'
  | 'sill'
  | 'threshold'
  | 'railing'
  | 'hardware'
  /** Střešní okno: krycí profily, vnitřní obložení (roof-window/). */
  | 'cover'
  | 'lining';

/** Výchozí barvy částí, které typ neurčuje (sklo, parapety, zábradlí) – jediné místo. */
export const FILL_COLORS = {
  glass: '#a9cfe8',
  innerSill: '#f1f1ef',
  outerSill: '#9aa0a6',
  railing: '#4a4a4a',
  hardware: '#8f9499',
};
export const GLASS_OPACITY = 0.35;
/** Poloviční tloušťka zasklení (izolační dvojsklo / trojsklo ~24 mm) a dveřní výplně v poli. */
export const GLASS_HALF = 12;
export const PANEL_HALF = 20;
/** Odsazení křídla od vnějšího líce rámu (mm). */
export const SASH_SETBACK = 10;

export interface FillPrism {
  readonly role: FillPartRole;
  readonly color: string;
  readonly opacity: number;
  /** Obrys v rovině okna (x, z); konvexní (3D tělesa). */
  readonly outer: readonly Vec2[];
  /** Vnitřní obrys prstence (rám, křídlo) se stejným počtem bodů. */
  readonly inner?: readonly Vec2[];
  readonly v0: number;
  readonly v1: number;
}

const prism = (
  role: FillPartRole,
  color: string,
  outer: readonly Vec2[],
  v0: number,
  v1: number,
  extra: { inner?: readonly Vec2[]; opacity?: number } = {},
): FillPrism => ({ role, color, opacity: extra.opacity ?? 1, outer, v0, v1, ...extra });

const rectXZ = (x0: number, x1: number, z0: number, z1: number) => rectPolygon({ x0, z0, x1, z1 });

function panelPrisms(p: FillBody, d0: number, d1: number): FillPrism[] {
  const t = p.type;
  const color = t.frame.color;
  const mid = (d0 + d1) / 2;
  const glass = (poly: readonly Vec2[]) =>
    prism('glass', FILL_COLORS.glass, poly, mid - GLASS_HALF, mid + GLASS_HALF, { opacity: GLASS_OPACITY });
  return shapedGrid(viewedType(t, p.fill.mirror, p.width, p.height)).panels.flatMap((sp) => {
    const fill = sp.panel.fill;
    if (fill === 'none') return [];
    const solidLeaf = fill === 'solid';
    if (!hasSash(sp.panel.op))
      return [
        solidLeaf ? prism('leaf', color, sp.polygon, mid - PANEL_HALF, mid + PANEL_HALF) : glass(sp.polygon),
      ];
    if (solidLeaf) return [prism('leaf', color, sp.polygon, d1 - t.door.leaf, d1)];
    if (t.frame.sash <= 0) return [glass(sp.polygon)];
    const inner = sashInner(sp.polygon, t.frame.sash);
    return [prism('sash', color, sp.polygon, d0 + SASH_SETBACK, d1, { inner }), glass(inner)];
  });
}

function extraPrisms(p: FillBody, d0: number, d1: number): FillPrism[] {
  const t = p.type;
  const out: FillPrism[] = [];
  if (t.kind === 'door' && t.door.threshold > 0)
    out.push(prism('threshold', t.frame.color, rectXZ(0, p.width, 0, t.door.threshold), d0, d1));
  if (t.railing > 0) {
    const v = d0 > 60 ? d0 / 2 : -60;
    const r = t.railing;
    const rails: [number, number, number, number, number][] = [
      [0, 40, 0, r, 20],
      [p.width - 40, p.width, 0, r, 20],
      [0, p.width, r - 40, r, 25],
      [0, p.width, r / 3 - 10, r / 3 + 10, 10],
      [0, p.width, (2 * r) / 3 - 10, (2 * r) / 3 + 10, 10],
    ];
    for (const [x0, x1, z0, z1, h] of rails)
      out.push(prism('railing', FILL_COLORS.railing, rectXZ(x0, x1, z0, z1), v - h, v + h));
  }
  return out;
}

/** Hranoly výplně v dané poloze: rám, sloupky a příčky, pole (křídlo, sklo, výplň), práh, zábradlí. */
export function fillPrisms(p: FillBody): FillPrism[] {
  const t = p.type;
  const v = viewedType(t, p.fill.mirror, p.width, p.height);
  const d0 = p.frameDepth;
  const d1 = d0 + t.frame.depth;
  const grid = shapedGrid(v);
  return [
    prism('frame', t.frame.color, frameOuter(v), d0, d1, { inner: frameInner(v) }),
    ...grid.bars.map((b) => prism('bar', t.frame.color, b.polygon, d0, d1)),
    ...panelPrisms(p, d0, d1),
    ...extraPrisms(p, d0, d1),
  ];
}
