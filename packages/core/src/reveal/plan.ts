// Ostění otvoru v půdorysu (O1; plán stěn Z4, rozhodnutí C; katalog okna-dveře 11): mezery ve vrstvách stěny
// a zalomené kousky. Průchozí otvor přeruší všechny vrstvy; povrchy zahnou k rámu, u prázdného otvoru do poloviny
// těla, vnější zateplení se přetáhne přes rám. Pravidlo je ve stack.ts, tady jen převod do půdorysu.
import { polygonClip } from '../covering/robust-clip.ts';
import { angleOf, arcData, arcPoints, sub, type Path, type Vec2 } from '../geometry/index.ts';
import { slopeAt, slopesOf } from '../junction/frame.ts';
import { clipAll, signedArea } from '../junction/half-plane.ts';
import type { Gap } from '../junction/types.ts';
import { pointAtStation } from '../opening/along.ts';
import { jambHalfPlane, jambModeOf } from '../opening/jamb-map.ts';
import type { Opening } from '../opening/types.ts';
import type { Wall } from '../wall/types.ts';
import { sliceAt } from '../window/cut.ts';
import { planRing, sOfX } from '../window/place.ts';
import type { OpeningReveal } from './build.ts';
import { NO_INSET, type Inset } from './stack.ts';

/**
 * Mimo úsek [a, b]: dvě nepřekrývající se oblasti (před `a`; za `a` i za `b`). U oblouku tak klín
 * ze středu nezasáhne protější stranu kružnice (Z5). Ostění radiálně / rovnoběžně podle otvoru.
 */
export const outside = (wall: Wall, o: Opening, a: number, b: number) => [
  [jambHalfPlane(wall.path, o, a, -1)],
  [jambHalfPlane(wall.path, o, a, 1), jambHalfPlane(wall.path, o, b, 1)],
];

/** Sklony hranic vrstev a místo, kde platí offsety (střed otvoru). */
interface Sloped {
  readonly frame: { readonly slopes?: ReturnType<typeof slopesOf> };
  readonly s: number;
}

/** Výseč mezikruží mezi vzdálenostmi `a`, `b` a offsety `lo`, `hi` na mřížce oblouku (jako pásy vrstev). */
function sector(p: Extract<Path, { kind: 'arc' }>, a: number, b: number, lo: number, hi: number): Vec2[] {
  const arc = arcData(p);
  const c = arc.center;
  const rAt = (off: number) => arc.radius - Math.sign(arc.sweep) * off;
  const a0 = angleOf(sub(pointAtStation(p, a, 0), c));
  let sw = angleOf(sub(pointAtStation(p, b, 0), c)) - a0;
  if (sw > Math.PI) sw -= 2 * Math.PI;
  if (sw < -Math.PI) sw += 2 * Math.PI;
  const poly = [...arcPoints(c, rAt(lo), a0, sw), ...arcPoints(c, rAt(hi), a0 + sw, -sw)];
  return signedArea(poly) >= 0 ? poly : poly.reverse();
}

/**
 * Obdélník (u oblouku výseč mezikruží) mezi vzdálenostmi `a`, `b` a offsety `lo`, `hi`. Leží na mřížce oblouku,
 * aby se jeho hrany spárovaly se sousedními kousky vrstvy; rovnoběžné ostění z výseče ořízne ostění otvoru
 * (body po přesné kružnici by se s tětivami pásu nepotkaly a vrstva by z půdorysu zmizela, revize 12-29).
 */
function quad(wall: Wall, o: Opening, a: number, b: number, lo: number, hi: number, sl: Sloped): Vec2[] {
  const p = wall.path;
  if (p.kind !== 'arc' || Math.abs(p.bulge) < 1e-9) {
    // Lichoběžníková stěna: hranice vrstev se po délce posouvají o sklon (STAV-steny-tvar).
    const at = (s: number, off: number) => pointAtStation(p, s, off + slopeAt(sl.frame, off) * (s - sl.s));
    return [at(a, lo), at(b, lo), at(b, hi), at(a, hi)];
  }
  if (jambModeOf(o) === 'radial') return sector(p, a, b, lo, hi);
  // O kolik se rovnoběžné ostění v hloubce vrstvy odchýlí od radiálního.
  const lean = (o.width * Math.max(Math.abs(lo), Math.abs(hi))) / arcData(p).radius + 1;
  const wide = sector(p, a - lean, b + lean, lo, hi);
  return clipAll(wide, [jambHalfPlane(p, o, a, 1), jambHalfPlane(p, o, b, -1)])[0] ?? [];
}

const gapOf = (layer: number, keep: Gap['keep'], extras: Vec2[][]): Gap =>
  extras.length ? { layer, keep, extras } : { layer, keep };

/** Obdélníkový otvor s rovným ostěním: v každé výšce stejný. */
function straightGaps(r: OpeningReveal, wall: Wall): Gap[] {
  const { s0, s1, opening: o } = r.place;
  const sl: Sloped = { frame: { slopes: slopesOf(r.layers) }, s: (s0 + s1) / 2 };
  const half = (s1 - s0) / 2;
  return r.layers.map((l, i) => {
    const reach = Math.min(half, r.stack.own[i]?.side ?? 0);
    const extras = r.stack.wraps
      .filter((w) => w.layer === l.index && w.to.side - w.from.side > 1e-6)
      .flatMap((w) => [
        quad(wall, o, s0 + w.from.side, s0 + w.to.side, w.lo, w.hi, sl),
        quad(wall, o, s1 - w.to.side, s1 - w.from.side, w.lo, w.hi, sl),
      ]);
    return gapOf(l.index, outside(wall, o, s0 + reach, s1 - reach), extras);
  });
}

/**
 * Obrys bez zdvojených a přímých vrcholů: zlomy ostění se vzorkují ±0,001 mm (window/cut.ts) a takové
 * mikrohrany rozbijí slučování kousků vrstvy (junction mergePieces) – stěna by z půdorysu zmizela.
 */
function cleanRing(pts: readonly Vec2[]): Vec2[] {
  const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) <= 0.05;
  const out: Vec2[] = [];
  for (const q of pts) {
    const last = out[out.length - 1];
    if (!last || !near(q, last)) out.push(q);
  }
  const [first, last] = [out[0], out[out.length - 1]];
  if (out.length > 1 && first && last && near(first, last)) out.pop();
  // Vrchol skoro na přímce sousedů (odchylka do 0,001 mm) je zbytečný.
  const at = (i: number): Vec2 => out[(i + out.length) % out.length] ?? { x: 0, y: 0 };
  const straight = (a: Vec2, b: Vec2, c: Vec2) =>
    Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) <=
    1e-3 * Math.hypot(c.x - a.x, c.y - a.y);
  return out.filter((q, i) => !straight(at(i - 1), q, at(i + 1)));
}

const closed = (pts: readonly Vec2[]) => pts.map((q) => [q.x, q.y] as [number, number]);

/** Tvar okna nebo ostění v rovině řezu: vrstva se přeruší v nejširším místě výřezu a zbytek se do něj vrátí. */
function shapedGaps(r: OpeningReveal, wall: Wall, z: number): Gap[] | null {
  const p = r.place;
  const rough = sliceAt(r.profile(NO_INSET), z);
  if (!rough) return null;
  const xs = rough.map((q) => q.x);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [sa, sb] = [sOfX(p, x0), sOfX(p, x1)];
  const keep = outside(wall, p.opening, Math.min(sa, sb), Math.max(sa, sb));
  const band = (v0: number, v1: number): Vec2[] => [
    { x: x0, y: v0 },
    { x: x1, y: v0 },
    { x: x1, y: v1 },
    { x: x0, y: v1 },
  ];
  const voidAt = (inset: Inset) => {
    const poly = sliceAt(r.profile(inset), z);
    return poly ? [closed(poly)] : [];
  };
  /** Materiál v pásu hloubek mezi světlostí `from` (null = celý pás) a `to`, převedený do půdorysu. */
  const between = (v: readonly [number, number], from: Inset | null, to: Inset): Vec2[][] => {
    const strip = [closed(band(v[0], v[1]))];
    const region = from ? polygonClip.intersection(strip, voidAt(from)) : [strip];
    return polygonClip
      .difference(region, voidAt(to))
      .map(([outer]) => cleanRing((outer ?? []).slice(0, -1).map(([x, y]) => ({ x, y }))))
      .filter((ring) => ring.length >= 3)
      .map((ring) => planRing(p, ring));
  };
  return r.layers.map((l, i) => {
    const wraps = r.parts.filter((w) => w.layer === l.index);
    const extras = [
      ...between(r.range(i), null, r.stack.own[i] ?? NO_INSET),
      ...wraps.flatMap((w) => between([w.v0, w.v1], w.from, w.to)),
    ];
    return gapOf(l.index, keep, extras);
  });
}

/** Mezery ve vrstvách stěny od průchozího otvoru; `z` = rovina řezu nad spodkem otvoru. */
export const revealGaps = (r: OpeningReveal, wall: Wall, z: number): Gap[] =>
  (r.shaped ? shapedGaps(r, wall, z) : null) ?? straightGaps(r, wall);
