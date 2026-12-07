// Ruční úprava půdorysné značky schodiště (K5b, doplněk E11 v navrh-schodiste-ai-2-archicad.md): zlom výchozí
// podle roviny řezu pohledu, volitelně „na stupni č.“ a natočený; popis ramene posunutý a otočený (např. kvůli
// příčce v patře nad). Úprava patří schodišti (podlaží nástupu), ukládá se jako úprava anotace se zámkem
// (základ 16, 28): zamčenou nejde měnit ani vrátit; „obnovit výchozí“ ji smaže. Posun popisu se ukládá v osách
// ramene (podél / vlevo), takže jde se schodištěm při posunu i otočení; zrcadlení ho převrátí (mapStair).
import { add, angleOf, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { runWalk } from './plan-lines.ts';

/** Posun a natočení popisu jednoho ramene (mm modelu v osách ramene, °). */
export interface StairLabelEdit {
  /** Posun ve směru výstupní čáry ramene (mm). */
  readonly along: number;
  /** Posun kolmo, kladně vlevo ve směru výstupu (mm). */
  readonly across: number;
  /** Natočení navíc proti výchozímu (°, kladně proti směru hodinových ručiček). */
  readonly angle: number;
}

export interface StairPlanMark {
  /** Zlom na stupni č. (číslo stupně od nástupu, 1…); chybí = podle roviny řezu pohledu. */
  readonly breakStep?: number;
  /** Natočení čáry zlomu k ose ramene (°); chybí = z typu schodiště. */
  readonly breakAngle?: number;
  /** Úpravy popisu po ramenech (klíč = pořadí ramene od 0; popis za celé schodiště = 0). */
  readonly labels?: Readonly<Record<string, StairLabelEdit>>;
  /** Zámek: úpravu nejde měnit ani vrátit (základ 16, 28). */
  readonly locked?: boolean;
}

/** Výška roviny zlomu tak, aby čára zlomu protnula stupeň č. `n` v polovině; null = stupeň není. */
export function markCutZ(g: StairGeometry, n: number): number | null {
  const t = g.layout.treads.find((x) => x.number === n);
  const r = t ? g.layout.runs[t.run] : undefined;
  return t && r ? t.z + r.rise / 2 : null;
}

/** Stupeň, do jehož nášlapu padne bod p (pro tažení zlomu myší), nebo null. */
export function treadAt(g: StairGeometry, p: Vec2): number | null {
  const t = g.layout.treads.find((x) => inside(x.outline, p));
  return t ? t.number : null;
}

function inside(poly: readonly Vec2[], p: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** Čitelný úhel textu (zdola nebo zprava). */
export const readable = (a: number) => (a > Math.PI / 2 + 1e-6 || a <= -Math.PI / 2 + 1e-6 ? a + Math.PI : a);

/** Výchozí místo popisu ramene: nad první přímou částí výstupní čáry, `lift` = odstup nad čarou (mm modelu). */
export function labelPlace(
  r: StairRun,
  lift: number,
  edit?: StairLabelEdit,
): { at: Vec2; angle: number; dir: Vec2 } {
  const w = runWalk(r);
  const [p, q] = [w[0] ?? r.start, w[1] ?? add(r.start, r.dir)];
  const dir = norm(sub(q, p));
  const angle = readable(angleOf(dir));
  const up = { x: -Math.sin(angle), y: Math.cos(angle) };
  const base = add(mul(add(p, q), 0.5), mul(up, lift));
  if (!edit) return { at: base, angle, dir };
  const at = add(add(base, mul(dir, edit.along)), mul(leftNormal(dir), edit.across));
  return { at, angle: angle + (edit.angle * Math.PI) / 180, dir };
}

/** Úprava po zrcadlení: posun kolmo a úhly opačně (levá a pravá strana se prohodí). */
export function flipPlanMark(m: StairPlanMark): StairPlanMark {
  const labels =
    m.labels &&
    Object.fromEntries(
      Object.entries(m.labels).map(([k, e]) => [k, { along: e.along, across: -e.across, angle: -e.angle }]),
    );
  return {
    ...m,
    ...(m.breakAngle !== undefined && { breakAngle: -m.breakAngle }),
    ...(labels && { labels }),
  };
}
