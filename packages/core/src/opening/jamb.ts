// Výřez otvoru ve vrstvách stěny (plán stěn Z4, rozhodnutí C): průchozí otvor přeruší všechny vrstvy;
// šířka otvoru je stavební otvor v jádru. Povrchové vrstvy obou stran zahnou do ostění, každá strana do
// poloviny těla (jádro + izolace) jako u volného konce (Z2); vrstva u jádra jde nejblíž k jádru. U okna
// se vnější zateplení přetáhne přes rám (opening/insulation-overlap.ts).
// Typ stěny může zahnutí omezit na jednu stranu nebo vypnout (`wrapOpenings`).
// Nika vyřízne jen to, co leží do hloubky od zvoleného líce; bez obalení.
import { angleOf, arcData, arcPoints, sub, type Vec2 } from '../geometry/index.ts';
import {
  boundary,
  frameLayers,
  frameNear,
  slopeAt,
  slopesOf,
  wrappedSides,
  type FrameLayer,
} from '../junction/frame.ts';
import { signedArea } from '../junction/half-plane.ts';
import type { Gap } from '../junction/types.ts';
import type { Model } from '../model/types.ts';
import { wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { LayerWrap, Wall } from '../wall/types.ts';
import { pointAtStation, stationAt } from './along.ts';
import { jambHalfPlane, jambModeOf, jambRing } from './jamb-map.ts';
import { openingLevels, openingSpan } from './geometry.ts';
import type { Opening } from './types.ts';
import { fillPlace } from '../window/place.ts';
import { exteriorOverlap } from './insulation-overlap.ts';
import { shapedFillGaps } from '../window/plan-gaps.ts';

/**
 * Mimo úsek [a, b]: dvě nepřekrývající se oblasti (před `a`; za `a` i za `b`). U oblouku tak klín
 * ze středu nezasáhne protější stranu kružnice (Z5). Ostění radiálně / rovnoběžně podle otvoru.
 */
const outside = (wall: Wall, o: Opening, a: number, b: number) => [
  [jambHalfPlane(wall.path, o, a, -1)],
  [jambHalfPlane(wall.path, o, a, 1), jambHalfPlane(wall.path, o, b, 1)],
];

/**
 * Obdélník (u oblouku výseč mezikruží) mezi vzdálenostmi `a`, `b` a offsety `lo`, `hi`. Radiální ostění
 * na mřížce oblouku (hrany se spárují se sousedními kousky vrstev), rovnoběžné po zhuštěných bodech.
 */
function quad(wall: Wall, o: Opening, a: number, b: number, lo: number, hi: number, sl?: Sloped): Vec2[] {
  // Lichoběžníková stěna: hranice vrstev se po délce posouvají o sklon (STAV-steny-tvar).
  const at = (s: number, off: number) =>
    pointAtStation(wall.path, s, off + (sl ? slopeAt(sl.frame, off) * (s - sl.s) : 0));
  const p = wall.path;
  if (p.kind !== 'arc' || Math.abs(p.bulge) < 1e-9) return [at(a, lo), at(b, lo), at(b, hi), at(a, hi)];
  if (jambModeOf(o) === 'parallel') {
    const poly = jambRing(p, o, [
      { s: a, off: lo },
      { s: b, off: lo },
      { s: b, off: hi },
      { s: a, off: hi },
    ]);
    return signedArea(poly) >= 0 ? poly : poly.reverse();
  }
  const arc = arcData(p);
  const c = arc.center;
  const rAt = (off: number) => arc.radius - Math.sign(arc.sweep) * off;
  const a0 = angleOf(sub(at(a, 0), c));
  let sw = angleOf(sub(at(b, 0), c)) - a0;
  if (sw > Math.PI) sw -= 2 * Math.PI;
  if (sw < -Math.PI) sw += 2 * Math.PI;
  const poly = [...arcPoints(c, rAt(lo), a0, sw), ...arcPoints(c, rAt(hi), a0 + sw, -sw)];
  return signedArea(poly) >= 0 ? poly : poly.reverse();
}

/** Sklony hranic vrstev a místo, kde platí offsety (střed otvoru). */
interface Sloped {
  readonly frame: { readonly slopes?: ReturnType<typeof slopesOf> };
  readonly s: number;
}

interface Wrap {
  /** O kolik vrstva zasahuje do otvoru od hrany stavebního otvoru (mm). */
  readonly reach: number;
  /** Zahnutý kousek: od `from` do `reach`, příčně od vnitřní hranice vrstvy k polovině těla. */
  readonly from: number;
  readonly lo: number;
  readonly hi: number;
}

/**
 * Zahnutí povrchových vrstev do ostění (klíč = index vrstvy). Bez okna do poloviny těla; s oknem jen
 * k líci rámu (`frame` = offsety líců rámu) – rám pak dosedá přímo na jádro ostění (připomínka
 * uživatele 2026-11-30).
 */
function wraps(
  layers: readonly FrameLayer[],
  half: number,
  frame?: [number, number],
  mode?: LayerWrap,
): Map<number, Wrap> {
  const out = new Map<number, Wrap>();
  const sorted = [...layers].sort((a, b) => a.lo - b.lo);
  const count = wrappedSides(sorted, mode);
  if (!count) return out;
  const { low: lowCount, high: highCount } = count;
  const low = sorted.slice(0, lowCount);
  const high = sorted.slice(sorted.length - highCount);
  const body = sorted.slice(lowCount, sorted.length - highCount);
  const bodyLo = Math.min(...body.map((l) => l.lo));
  const bodyHi = Math.max(...body.map((l) => l.hi));
  const mid = !low.length ? bodyLo : !high.length ? bodyHi : (bodyLo + bodyHi) / 2;
  const clamp = (x: number) => Math.max(bodyLo, Math.min(bodyHi, x));
  const midOf = (dir: -1 | 1) => (frame ? clamp(dir < 0 ? frame[0] : frame[1]) : mid);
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
      const m = midOf(dir);
      out.set(l.index, { reach, from, lo: Math.min(inner, m), hi: Math.max(inner, m) });
      depth += a;
    }
  }
  return out;
}

/** Offsety líců rámu okna v otvoru (seřazené), nebo undefined (prázdný otvor). */
function frameFaces(model: Model, o: Opening): [number, number] | undefined {
  const p = fillPlace(model, o);
  if (!p) return undefined;
  const a = p.vExt + p.inward * p.frameDepth;
  const b = p.vExt + p.inward * (p.frameDepth + p.type.frame.depth);
  return [Math.min(a, b), Math.max(a, b)];
}

function throughGaps(model: Model, wall: Wall, o: Opening): Gap[] {
  const { s0, s1 } = openingSpan(o);
  const layers = frameLayers(model, wall, fracAt(wall, (s0 + s1) / 2));
  const sl: Sloped = { frame: { slopes: slopesOf(layers) }, s: (s0 + s1) / 2 };
  const half = (s1 - s0) / 2;
  const frame = frameFaces(model, o);
  const w = wraps(layers, half, frame, model.wallTypes[wall.typeId]?.wrapOpenings);
  const ext = exteriorOverlap(model, o, layers, frame, half);
  return layers.map((l) => {
    const wr = w.get(l.index);
    // Vnější izolace a povrchy na ní se u okna přetáhnou do otvoru o přesah (zateplení přes rám).
    const shift = ext && (ext.insulation.has(l.index) || ext.finishes.has(l.index)) ? ext.ov : 0;
    const r = Math.min(half, (wr?.reach ?? 0) + shift);
    const keep = outside(wall, o, s0 + r, s1 - r);
    const extras: Vec2[][] = [];
    if (wr && wr.reach - wr.from > 1e-6) {
      const from = Math.min(half, wr.from + shift);
      extras.push(
        quad(wall, o, s0 + from, s0 + r, wr.lo, wr.hi, sl),
        quad(wall, o, s1 - r, s1 - from, wr.lo, wr.hi, sl),
      );
    }
    const strip = ext?.strip?.index === l.index ? ext.strip : undefined;
    if (strip && ext)
      extras.push(
        quad(wall, o, s0, s0 + ext.ov, strip.lo, strip.hi, sl),
        quad(wall, o, s1 - ext.ov, s1, strip.lo, strip.hi, sl),
      );
    return extras.length ? { layer: l.index, keep, extras } : { layer: l.index, keep };
  });
}

function nicheGaps(model: Model, wall: Wall, o: Opening): Gap[] {
  const { s0, s1 } = openingSpan(o);
  const faces = wallSection(model, wall, undefined, fracAt(wall, (s0 + s1) / 2)).faces;
  const face = o.side === 'ref' ? faces.ref : faces.opp;
  const into = Math.sign((o.side === 'ref' ? faces.opp : faces.ref) - face);
  const st = stationAt(wall.path, (s0 + s1) / 2);
  const beyond = boundary(frameNear(model, wall, st.point), face + into * o.depth, {
    x: st.normal.x * into,
    y: st.normal.y * into,
  });
  return frameLayers(model, wall, fracAt(wall, (s0 + s1) / 2)).map((l) => ({
    layer: l.index,
    keep: [
      ...outside(wall, o, s0, s1),
      [jambHalfPlane(wall.path, o, s0, 1), jambHalfPlane(wall.path, o, s1, -1), beyond],
    ],
  }));
}

/**
 * Mezery ve vrstvách stěny od otvorů, které ji v rovině řezu přeruší. `level` = výška roviny řezu nad
 * ±0,000 (okno s tvarem nebo ostěním se řeže v ní; chybí nebo leží mimo otvor = střed otvoru – rovina
 * řezu zvednutá nad rovinu pohledu, STAV-rovina-rezu).
 */
export function openingGaps(model: Model, wall: Wall, openings: readonly Opening[], level?: number): Gap[] {
  return openings.flatMap((o) => {
    if (o.kind === 'niche') return nicheGaps(model, wall, o);
    if (o.fill) {
      const lv = openingLevels(model, o, wall);
      const inside = level !== undefined && level >= lv.bottom && level <= lv.top;
      const shaped = shapedFillGaps(model, wall, o, inside ? level : (lv.bottom + lv.top) / 2);
      if (shaped) return shaped;
    }
    return throughGaps(model, wall, o);
  });
}
