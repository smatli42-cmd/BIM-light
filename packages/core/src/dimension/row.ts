// Řada kót (skupina zarovnání) jako celek: společná délka odkazových čar a čísla, která by se kryla.
// Krátká kóta (příčka 125 v 1 : 100) nemá na číslo místo – zvedne se nad sousední, stejně jako v řezu
// (section-dim/spread.ts, ČSN 01 3130). Počítá se při kreslení, nic se neukládá (základ 4); číslo posunuté
// rukou zůstává, kde je.
import {
  add,
  carrierOf,
  dist,
  dot,
  leftNormal,
  minOf,
  mul,
  nearestOnPath,
  norm,
  projectOnCarrier,
  sub,
  tangentAt,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { spreadRow, type NumberMove, type RowNumber, type RowText } from '../section-dim/spread.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { lineAnchor } from './align.ts';
import { dimensionText } from './format.ts';
import type { DimensionLayout } from './layout.ts';
import { textPlace } from './layout-text.ts';
import { dimensionProblem, facePath, measureDimension } from './measure.ts';
import { openingDimBelow } from './opening-text.ts';
import { radialPoints } from './radial.ts';
import type { Dimension, LinearDimension } from './types.ts';

/** Body na kótovací čáře (base, pB) a body líců nejblíž čáře (sA, sB) – odkud vedou odkazové čáry. */
export function anchors(model: Model, d: LinearDimension) {
  const fa = facePath(model, d.refs[0]);
  const fb = facePath(model, d.refs[1]);
  const radial = radialPoints(fa, fb, d.offset);
  const base = radial?.base ?? add(lineAnchor(fa, d), mul(tangentAt(fa, 'start'), d.offset));
  const pB = radial?.pB ?? projectOnCarrier(base, carrierOf(fb));
  // Odkazová čára začíná v bodě líce nejblíž kótovací čáře (u konce líce), ne uprostřed líce – jinak by
  // kóta k líci kolmé stěny (kóta celé stěny) táhla čáru přes celý dům (oprava 2026-11-26).
  const [sA, sB] = [nearestOnPath(fa, base).point, nearestOnPath(fb, pB).point];
  return { base, pB, sA, sB, reach: Math.min(dist(sA, base), dist(sB, pB)) };
}

/**
 * Jak daleko od kótovací čáry začínají odkazové čáry celé řady (skupina zarovnání): u nejbližšího
 * kótovaného místa řady. Řada kót celé stěny s příčkami pak má všechny odkazové čáry stejně dlouhé –
 * končí u líce kótované stěny, ne za ní (hlášení uživatele 2026-11-26). 0 = řada kótovanou věc protíná.
 */
export function rowReach(model: Model, d: LinearDimension, own: number): number {
  if (!d.alignGroupId) return own;
  const row = Object.values(model.dimensions).filter(
    (x): x is LinearDimension =>
      x.kind === 'linear' && !x.arc && x.alignGroupId === d.alignGroupId && x.id !== d.id,
  );
  // Vadná kóta řady (revize 28-1) se do společného rozvrhu nepočítá – vypadne jen ona.
  const ok = row.filter((x) => !dimensionProblem(model, x));
  return minOf(
    ok.map((x) => anchors(model, x).reach),
    own,
  );
}

type Moves = ReadonlyMap<string, NumberMove>;
/** Kóty, které pohled kreslí (view/dimension-visible.ts); pro model a pohled jeden a týž objekt. */
export type ShownDims = ReadonlySet<Id> & {
  /** Písmena a šipky značek řezů v pohledu: číslo, které ustoupí, nesmí ani na ně. */
  readonly marks?: readonly Placed[];
};
const cache = new WeakMap<Model | ShownDims, Map<string, Moves>>();

/** Text kóty na svém místě ve výkresu. */
export interface Placed {
  readonly at: Vec2;
  readonly angle: number;
  readonly text: string;
  /** Rozměr v mm na papíře, když to není číslo kóty (značka řezu). */
  readonly size?: readonly [number, number];
}
export interface NumberAt {
  readonly d: Dimension;
  readonly ends: readonly [Vec2, Vec2];
  readonly length: number;
  readonly number: Placed;
  /** Výška otvoru pod čarou. */
  readonly below: readonly Placed[];
}

/** Konce kótovací čáry přímé kóty; null = jiný druh (oblouk, poloměr, úhel). */
function lineEnds(model: Model, d: Dimension): readonly [Vec2, Vec2] | null {
  if (d.kind === 'linear') {
    if (d.arc) return null;
    const { base, pB } = anchors(model, d);
    return [base, pB];
  }
  if (d.kind !== 'length' || (d.measure && d.measure !== 'chord')) return null;
  const { start, end } = facePath(model, d.ref);
  const n = mul(leftNormal(norm(sub(end, start))), d.offset);
  return [add(start, n), add(end, n)];
}

/** Číslo přímé kóty tam, kde by stálo bez ustupování (i posunuté rukou). */
export function numberAt(model: Model, d: Dimension, scale: number, paper: DimensionSettings): NumberAt[] {
  if (dimensionProblem(model, d)) return [];
  const ends = lineEnds(model, d);
  if (!ends) return [];
  const [a, b] = ends;
  const { textAt, belowAt, textAngle: angle } = textPlace(a, b, scale, paper);
  const byHand = mul(norm(sub(b, a)), d.textShift ?? 0);
  const value = measureDimension(model, d);
  const below = openingDimBelow(model, d, value, { height: true, sill: true, levels: false }, paper)[0];
  return [
    {
      d,
      ends,
      length: dist(a, b),
      number: { at: add(textAt, byHand), angle, text: dimensionText(d, value, paper) },
      below: below ? [{ at: add(belowAt, byHand), angle, text: below }] : [],
    },
  ];
}

const axis = (angle: number): Vec2 => ({ x: Math.cos(angle), y: Math.sin(angle) });
/** Text v souřadnicích podél (s) a napříč (t) řady ve směru `angle`. */
export const inRow = (p: Placed, angle: number) => ({
  s: dot(p.at, axis(angle)),
  t: dot(p.at, leftNormal(axis(angle))),
  text: p.text,
  turn: p.angle - angle,
  ...(p.size && { size: p.size }),
});

/**
 * Posuny čísel přímých řad podlaží (jednou pro model, měřítko a nastavení kót). Řady jdou po sobě: číslo, které
 * ustoupí, nesmí na číslo žádné jiné kóty – ani tam, kam už ustoupilo číslo předchozí řady. Kótě, kterou pohled
 * nekreslí (skrytá fáze, skupina anotací, skrytí v pohledu; `shown`), se nic neuhýbá.
 */
function storeyMoves(
  model: Model,
  storeyId: Id,
  scale: number,
  paper: DimensionSettings,
  shown?: ShownDims,
): Moves {
  const key = `${storeyId}|${scale}|${JSON.stringify(paper)}`;
  const known = cache.get(shown ?? model) ?? new Map<string, Moves>();
  cache.set(shown ?? model, known);
  const hit = known.get(key);
  if (hit) return hit;
  const all = Object.values(model.dimensions)
    .filter((d) => d.storeyId === storeyId && (!shown || shown.has(d.id)))
    .flatMap((d) => numberAt(model, d, scale, paper));
  const rows = new Map<Id, NumberAt[]>();
  for (const x of all) {
    const gid = x.d.kind === 'linear' ? x.d.alignGroupId : null;
    if (gid) rows.set(gid, [...(rows.get(gid) ?? []), x]);
  }
  const out = new Map<string, NumberMove>();
  const now = new Map(all.map((x) => [x.d.id, x.number]));
  for (const row of rows.values()) {
    const angle = row[0]?.number.angle ?? 0;
    const numbers = row.flatMap((x): RowNumber[] =>
      x.d.textShift ? [] : [{ ...inRow(x.number, angle), id: x.d.id, length: x.length }],
    );
    const fixed = row.flatMap((x): RowText[] =>
      [...(x.d.textShift ? [x.number] : []), ...x.below].map((p) => inRow(p, angle)),
    );
    if (!spreadRow(numbers, paper, scale, { fixed }).size) continue;
    const beside = all
      .filter((x) => !row.includes(x))
      .flatMap((x) => [now.get(x.d.id) ?? x.number, ...x.below])
      .concat(shown?.marks ?? [])
      .map((p) => inRow(p, angle));
    for (const [id, v] of spreadRow(numbers, paper, scale, { fixed, beside })) {
      out.set(id, v);
      const was = now.get(id) as Placed;
      const move = add(mul(axis(angle), v.shift), mul(leftNormal(axis(angle)), v.lift));
      now.set(id, { ...was, at: add(was.at, move) });
    }
  }
  known.set(key, out);
  return out;
}

/** Rozložení kóty řetězu s číslem, které ustoupilo sousedním; samostatná a posunutá kóta beze změny. */
export function withRowSpread(
  model: Model,
  d: Dimension,
  lay: DimensionLayout,
  scale: number,
  paper: DimensionSettings,
  shown?: ShownDims,
): DimensionLayout {
  if (d.kind !== 'linear' || d.arc || !d.alignGroupId || d.textShift) return lay;
  const v = storeyMoves(model, d.storeyId, scale, paper, shown).get(d.id);
  const [a, b] = lay.ticks.map((t) => t.at);
  if (!v || !a || !b) return lay;
  const u = { x: Math.cos(lay.textAngle), y: Math.sin(lay.textAngle) };
  const up = leftNormal(u);
  const along = mul(u, v.shift);
  const textAt = add(add(lay.textAt, along), mul(up, v.lift));
  // Číslo mimo svůj úsek dostane od úseku čárku, ať je jasné, co měří.
  const mid = mul(add(a, b), 0.5);
  const edge = (paper.textHeight / 2 + paper.textGap / 4) * scale * Math.sign(dot(sub(textAt, mid), up));
  const away = Math.abs(v.shift) > dist(a, b) / 2;
  const leader = away ? ([mid, sub(textAt, mul(up, edge))] as const) : null;
  return { ...lay, textAt, moved: { along, leader } };
}
