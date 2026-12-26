// Kde na křídle sedí kování a kam míří (pokyn uživatele 2026-12-26): otvíravé a posuvné pole má kliku proti závěsům,
// sklopné nahoře uprostřed, vyklápěcí a kyvné dole uprostřed (zavřená páčka leží podél profilu křídla), pevné nic.
// Dvě křídla na štulpu mají jednu kliku, na hlavním křídle. Obrys pole hlídá šikmá a oblouková okna.
import type { Vec2 } from '../geometry/index.ts';
import { slides, turnsSideways, type GridPanel, type GridRect } from '../panel-grid/types.ts';
import type { WindowType } from './types.ts';

/** Pole okna, jak ho vidí kování (jádro i obrázek v Editoru typů). */
export interface HandlePanel {
  readonly rect: GridRect;
  readonly polygon: readonly Vec2[];
  readonly panel: GridPanel;
}

export interface HandleSpot {
  readonly x: number;
  readonly z: number;
  /** Směr zavřené páčky v rovině okna (jednotkový). */
  readonly lever: Vec2;
  /** Klika na boku křídla (otvíravé, posuvné); jinak uprostřed vodorovného profilu. */
  readonly side: boolean;
}

/** Nejmenší vzdálenost osy kliky od konce svislé hrany křídla (mm). */
const END = 80;
/** Osa kliky od hrany plného křídla (dveřní zámek) a křídla bez rámu (mm). */
const LOCK = 70;

export const isSolidPanel = (p: GridPanel): boolean => p.fill === 'solid';

const railInset = (t: WindowType, p: GridPanel): number =>
  t.frame.sash > 0 && !isSolidPanel(p) ? t.frame.sash / 2 : LOCK;

/** Rozsah obrysu ve směru `of` na přímce, kde má druhá souřadnice hodnotu `v`. */
function across(poly: readonly Vec2[], of: 'x' | 'y', v: number): [number, number] | null {
  const by = of === 'x' ? 'y' : 'x';
  const hits = poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    if (a[by] === b[by]) return Math.abs(a[by] - v) < 1e-6 ? [a[of], b[of]] : [];
    const t = (v - a[by]) / (b[by] - a[by]);
    return t < -1e-9 || t > 1 + 1e-9 ? [] : [a[of] + (b[of] - a[of]) * t];
  });
  return hits.length ? [Math.min(...hits), Math.max(...hits)] : null;
}

const clamp = (v: number, lo: number, hi: number) =>
  lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));

/** Klika na boku proti závěsům, ve výšce podle typu, na rovné části hrany křídla. */
function sideSpot(t: WindowType, p: HandlePanel): HandleSpot {
  const { rect: r, polygon } = p;
  const right = p.panel.hinge === 'left';
  const edge = right ? r.x1 : r.x0;
  const onEdge = polygon.filter((q) => Math.abs(q.x - edge) < 1).map((q) => q.y);
  const [lo, hi] = onEdge.length > 1 ? [Math.min(...onEdge), Math.max(...onEdge)] : [r.z0, r.z1];
  const h = t.hardware.handleHeight;
  const z = clamp(h > 0 ? h : (r.z0 + r.z1) / 2, lo + END, hi - END);
  const span = across(polygon, 'x', z) ?? [r.x0, r.x1];
  const inset = railInset(t, p.panel);
  const plain = t.hardware.handle === 'lever' || t.hardware.handle === 'knob' || t.hardware.handle === 'pull';
  return {
    x: right ? span[1] - inset : span[0] + inset,
    z,
    lever: plain ? { x: right ? -1 : 1, y: 0 } : { x: 0, y: -1 },
    side: true,
  };
}

/** Klika uprostřed horního (`top`) nebo spodního profilu, páčka podél něj; `dir` = na kterou stranu. */
function railSpot(t: WindowType, p: HandlePanel, top: boolean, dir: 1 | -1): HandleSpot | null {
  const { rect: r, polygon } = p;
  const x = (r.x0 + r.x1) / 2;
  const at = (q: number) => across(polygon, 'y', q)?.[top ? 1 : 0];
  const [z, a, b] = [at(x), at(x - 1), at(x + 1)];
  if (z === undefined || a === undefined || b === undefined) return null;
  // Šikmý profil: páčka sleduje jeho sklon, osa je od hrany kolmo.
  const l = Math.hypot(2, b - a);
  const lever = { x: (2 / l) * dir, y: ((b - a) / l) * dir };
  const [nx, nz] = [((b - a) / l) * (top ? 1 : -1), (2 / l) * (top ? -1 : 1)];
  const inset = railInset(t, p.panel);
  return { x: x + nx * inset, z: z + nz * inset, lever, side: false };
}

/** Vedlejší křídlo štulpu (bez kliky): hlavní je otvíravě-sklopné, pak širší, při shodě pravé (zrcadlené levé). */
function isPassive(p: HandlePanel, all: readonly HandlePanel[], mirror: boolean): boolean {
  if (!turnsSideways(p.panel.op)) return false;
  const left = p.panel.hinge === 'left';
  const mate = all.find(
    (q) =>
      turnsSideways(q.panel.op) &&
      q.panel.hinge !== p.panel.hinge &&
      Math.abs(left ? q.rect.x0 - p.rect.x1 : p.rect.x0 - q.rect.x1) < 1 &&
      Math.min(p.rect.z1, q.rect.z1) - Math.max(p.rect.z0, q.rect.z0) > 1,
  );
  if (!mate) return false;
  const rank = (q: HandlePanel) => (q.panel.op === 'tilt-turn' ? 1 : 0);
  const width = (q: HandlePanel) => q.rect.x1 - q.rect.x0;
  const more = rank(mate) - rank(p) || Math.sign(Math.round(width(mate) - width(p)));
  return more ? more > 0 : left !== mirror;
}

/** Místo kliky pole; null = pole kování nemá. `mirror` = zrcadlený kus (pole už zrcadlená jsou). */
export function handleSpot(
  t: WindowType,
  p: HandlePanel,
  all: readonly HandlePanel[],
  mirror: boolean,
): HandleSpot | null {
  const op = p.panel.op;
  if (t.hardware.handle === 'none' || p.panel.fill === 'none') return null;
  if (turnsSideways(op) || slides(op)) return isPassive(p, all, mirror) ? null : sideSpot(t, p);
  if (op === 'fixed' || op === 'fixed-sash') return null;
  const top = op === 'tilt' || (!!t.roof && t.roof.control === 'top');
  return railSpot(t, p, top, mirror ? -1 : 1);
}
