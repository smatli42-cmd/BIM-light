// Výřez otvoru ve vrstvách stěny (plán stěn Z4, rozhodnutí C): průchozí otvor přeruší všechny vrstvy;
// šířka otvoru je stavební otvor v jádru. Povrchové vrstvy obou stran zahnou do ostění, každá strana do
// poloviny těla (jádro + izolace) jako u volného konce (Z2); vrstva u jádra jde nejblíž k jádru.
// Nika vyřízne jen to, co leží do hloubky od zvoleného líce; bez obalení.
import { angleOf, arcData, arcPoints, sub, type Vec2 } from '../geometry/index.ts';
import { boundary, frameLayers, frameNear, type FrameLayer } from '../junction/frame.ts';
import { halfPlane, signedArea, type HalfPlane } from '../junction/half-plane.ts';
import type { Gap } from '../junction/types.ts';
import type { Model } from '../model/types.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { pointAtStation, stationAt } from './along.ts';
import { openingLevels, openingSpan } from './geometry.ts';
import type { Opening } from './types.ts';
import { shapedFillGaps } from '../window/plan-gaps.ts';

/** Polorovina „před“ (dir = −1) nebo „za“ (dir = +1) příčnou čárou ve vzdálenosti `s`. */
function across(wall: Wall, s: number, dir: -1 | 1): HalfPlane {
  const st = stationAt(wall.path, s);
  return halfPlane(st.point, st.normal, { x: st.tangent.x * dir, y: st.tangent.y * dir });
}

/**
 * Mimo úsek [a, b]: dvě nepřekrývající se oblasti (před `a`; za `a` i za `b`). U oblouku tak klín
 * ze středu nezasáhne protější stranu kružnice (Z5).
 */
const outside = (wall: Wall, a: number, b: number) => [
  [across(wall, a, -1)],
  [across(wall, a, 1), across(wall, b, 1)],
];

/** Obdélník (u oblouku výseč mezikruží) mezi vzdálenostmi `a`, `b` a offsety `lo`, `hi`. */
function quad(wall: Wall, a: number, b: number, lo: number, hi: number): Vec2[] {
  const at = (s: number, o: number) => pointAtStation(wall.path, s, o);
  const p = wall.path;
  if (p.kind !== 'arc' || Math.abs(p.bulge) < 1e-9) return [at(a, lo), at(b, lo), at(b, hi), at(a, hi)];
  const arc = arcData(p);
  const c = arc.center;
  const rAt = (o: number) => arc.radius - Math.sign(arc.sweep) * o;
  const a0 = angleOf(sub(at(a, 0), c));
  let sw = angleOf(sub(at(b, 0), c)) - a0;
  if (sw > Math.PI) sw -= 2 * Math.PI;
  if (sw < -Math.PI) sw += 2 * Math.PI;
  const poly = [...arcPoints(c, rAt(lo), a0, sw), ...arcPoints(c, rAt(hi), a0 + sw, -sw)];
  return signedArea(poly) >= 0 ? poly : poly.reverse();
}

interface Wrap {
  /** O kolik vrstva zasahuje do otvoru od hrany stavebního otvoru (mm). */
  readonly reach: number;
  /** Zahnutý kousek: od `from` do `reach`, příčně od vnitřní hranice vrstvy k polovině těla. */
  readonly from: number;
  readonly lo: number;
  readonly hi: number;
}

/** Zahnutí povrchových vrstev do ostění (klíč = index vrstvy). */
function wraps(layers: readonly FrameLayer[], half: number): Map<number, Wrap> {
  const out = new Map<number, Wrap>();
  const sorted = [...layers].sort((a, b) => a.lo - b.lo);
  const lowCount = sorted.findIndex((l) => !l.finish);
  if (lowCount < 0) return out;
  const highCount = [...sorted].reverse().findIndex((l) => !l.finish);
  const low = sorted.slice(0, lowCount);
  const high = sorted.slice(sorted.length - highCount);
  const body = sorted.slice(lowCount, sorted.length - highCount);
  const bodyLo = Math.min(...body.map((l) => l.lo));
  const bodyHi = Math.max(...body.map((l) => l.hi));
  const mid = !low.length ? bodyLo : !high.length ? bodyHi : (bodyLo + bodyHi) / 2;
  // Od jádra ven: vrstva u jádra zahne nejblíž hraně otvoru.
  const sides: [FrameLayer[], -1 | 1][] = [
    [[...low].reverse(), -1],
    [high, 1],
  ];
  for (const [finishes, dir] of sides) {
    let depth = 0;
    for (const l of finishes) {
      const a = l.hi - l.lo;
      const from = Math.min(depth, half);
      const reach = Math.min(depth + a, half);
      const inner = dir < 0 ? l.hi : l.lo;
      out.set(l.index, { reach, from, lo: Math.min(inner, mid), hi: Math.max(inner, mid) });
      depth += a;
    }
  }
  return out;
}

function throughGaps(model: Model, wall: Wall, o: Opening): Gap[] {
  const { s0, s1 } = openingSpan(o);
  const layers = frameLayers(model, wall);
  const w = wraps(layers, (s1 - s0) / 2);
  return layers.map((l) => {
    const wr = w.get(l.index);
    const r = wr?.reach ?? 0;
    const keep = outside(wall, s0 + r, s1 - r);
    if (!wr || wr.reach - wr.from < 1e-6) return { layer: l.index, keep };
    const extras = [
      quad(wall, s0 + wr.from, s0 + wr.reach, wr.lo, wr.hi),
      quad(wall, s1 - wr.reach, s1 - wr.from, wr.lo, wr.hi),
    ];
    return { layer: l.index, keep, extras };
  });
}

function nicheGaps(model: Model, wall: Wall, o: Opening): Gap[] {
  const { s0, s1 } = openingSpan(o);
  const faces = wallSection(model, wall).faces;
  const face = o.side === 'ref' ? faces.ref : faces.opp;
  const into = Math.sign((o.side === 'ref' ? faces.opp : faces.ref) - face);
  const st = stationAt(wall.path, (s0 + s1) / 2);
  const beyond = boundary(frameNear(model, wall, st.point), face + into * o.depth, {
    x: st.normal.x * into,
    y: st.normal.y * into,
  });
  return frameLayers(model, wall).map((l) => ({
    layer: l.index,
    keep: [...outside(wall, s0, s1), [across(wall, s0, 1), across(wall, s1, -1), beyond]],
  }));
}

/**
 * Mezery ve vrstvách stěny od otvorů, které ji v rovině řezu přeruší. `level` = výška roviny řezu nad
 * ±0,000 (okno s tvarem nebo ostěním se řeže v ní; chybí = střed otvoru).
 */
export function openingGaps(model: Model, wall: Wall, openings: readonly Opening[], level?: number): Gap[] {
  return openings.flatMap((o) => {
    if (o.kind === 'niche') return nicheGaps(model, wall, o);
    if (o.fill) {
      const lv = openingLevels(model, o, wall);
      const shaped = shapedFillGaps(model, wall, o, level ?? (lv.bottom + lv.top) / 2);
      if (shaped) return shaped;
    }
    return throughGaps(model, wall, o);
  });
}
