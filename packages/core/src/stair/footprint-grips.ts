// Úchopy hranic hotového schodiště (navrh-schodiste-2 část 2.3, U6 bod 4, doplněk E3; základ 25): na okrajích
// zón – konec a začátek ramene, levý a pravý okraj (střed hrany) – a na bodech obrysu podesty, jako obrys
// desky. Hýbe se uchopená hranice, ostatní stojí; bod obrysu podesty, který leží na pohnuté hranici ramene
// (společná hrana ramene a podesty), jde s ní. Zabíhavé rameno má úchop v každém bodě okraje. Tažení konce
// ramene: b „přizpůsobit“ (fit) → stupně se natáhnou, b pevné → stupně zůstanou a roste vodorovný kus
// (podesta) – obojí dělá kostra sama (division.going). Výsledkem je celá stopa pro `stair.setFootprint`.
import { add, dist, dot, leftNormal, mid, mul, sub, type Vec2 } from '../geometry/index.ts';
import { flightDir, isArcFlight, isRiserOnly, isStraightFlight, type StairZone } from './footprint.ts';
import { arcGrips, dragArcGrip, type ArcGripKind } from './footprint-grips-arc.ts';
import { followEdge } from './landing-edit.ts';
import { autoLanding } from './skeleton-landing.ts';

export type FootprintGripKind =
  'start' | 'end' | 'left' | 'right' | 'left-point' | 'right-point' | 'outline' | ArcGripKind;

export interface FootprintGrip {
  readonly point: Vec2;
  readonly zone: number;
  readonly kind: FootprintGripKind;
  /** Bod okraje zabíhavého ramene nebo obrysu podesty. */
  readonly index: number;
}

const SAME = 0.5;

/** Obrys podesty (u `auto` spočítaný mezi sousedními rameny), nebo null. */
export function landingOutline(zones: readonly StairZone[], i: number): readonly Vec2[] | null {
  const z = zones[i];
  if (z?.kind !== 'landing') return null;
  if (z.outline !== 'auto') return z.outline;
  const [p, n] = [zones[i - 1], zones[i + 1]];
  return p?.kind === 'flight' && n?.kind === 'flight' ? autoLanding(p, n) : null;
}

/** Úchopy stopy v pořadí zón. */
export function footprintGrips(zones: readonly StairZone[]): FootprintGrip[] {
  const out: FootprintGrip[] = [];
  zones.forEach((z, zone) => {
    if (z.kind === 'landing') {
      (landingOutline(zones, zone) ?? []).forEach((point, index) =>
        out.push({ point, zone, kind: 'outline', index }),
      );
      return;
    }
    if (isRiserOnly(z)) return;
    if (isArcFlight(z)) {
      for (const a of arcGrips(z)) out.push({ point: a.point, zone, kind: a.kind, index: 0 });
      return;
    }
    if (!isStraightFlight(z)) {
      z.left.forEach((point, index) => out.push({ point, zone, kind: 'left-point', index }));
      z.right.forEach((point, index) => out.push({ point, zone, kind: 'right-point', index }));
      return;
    }
    const [l0, l1, r0, r1] = [z.left[0], z.left[1], z.right[0], z.right[1]] as [Vec2, Vec2, Vec2, Vec2];
    out.push({ point: mid(l0, r0), zone, kind: 'start', index: 0 });
    out.push({ point: mid(l1, r1), zone, kind: 'end', index: 0 });
    out.push({ point: mid(l0, l1), zone, kind: 'left', index: 0 });
    out.push({ point: mid(r0, r1), zone, kind: 'right', index: 0 });
  });
  return out;
}

/** Přímé rameno s pohnutou hranou: nové okraje, posun a pohnutá hrana (dva body před posunem). */
function dragStraight(z: StairZone & { kind: 'flight' }, g: FootprintGrip, to: Vec2) {
  const [l0, l1, r0, r1] = [z.left[0], z.left[1], z.right[0], z.right[1]] as [Vec2, Vec2, Vec2, Vec2];
  const d = flightDir(z);
  const axis = g.kind === 'start' || g.kind === 'end' ? d : leftNormal(d);
  const v = mul(axis, dot(sub(to, g.point), axis));
  const edge: [Vec2, Vec2] =
    g.kind === 'start' ? [l0, r0] : g.kind === 'end' ? [l1, r1] : g.kind === 'left' ? [l0, l1] : [r0, r1];
  const mv = (p: Vec2) => (edge.some((e) => dist(e, p) < SAME) ? add(p, v) : p);
  return { edge, v, zone: { ...z, left: z.left.map(mv), right: z.right.map(mv) } };
}

/** Stopa po tažení úchopu do bodu `to` (nebo text, když úchop neexistuje). */
export function dragFootprintGrip(
  zones: readonly StairZone[],
  g: FootprintGrip,
  to: Vec2,
): StairZone[] | string {
  const z = zones[g.zone];
  if (!z) return `Zóna ${g.zone + 1} neexistuje`;
  const at = (i: number, p: Vec2) => (q: Vec2, k: number) => (k === i ? p : q);
  if (z.kind === 'landing') {
    const o = landingOutline(zones, g.zone);
    if (!o) return `Zóna ${g.zone + 1}: obrys podesty nejde spočítat`;
    return zones.map((x, k) => (k === g.zone ? { ...z, outline: o.map(at(g.index, to)) } : x));
  }
  if (g.kind === 'arc-end' || g.kind === 'arc-inner' || g.kind === 'arc-outer') {
    if (!isArcFlight(z)) return `Zóna ${g.zone + 1}: úchop oblouku jen u ramene po oblouku`;
    const next = dragArcGrip(z, g.kind, to);
    return zones.map((x, k) => (k === g.zone ? next : x));
  }
  if (g.kind === 'left-point' || g.kind === 'right-point') {
    const side = g.kind === 'left-point' ? 'left' : 'right';
    return zones.map((x, k) => (k === g.zone ? { ...z, [side]: z[side].map(at(g.index, to)) } : x));
  }
  if (!isStraightFlight(z)) return `Zóna ${g.zone + 1}: úchop hrany jen u přímého ramene`;
  const r = dragStraight(z, g, to);
  // Obrys sousední podesty sleduje pohnutou hranu (landing-edit.ts); ostatní zóny stojí.
  return zones.map((x, k) => {
    if (k === g.zone) return r.zone;
    if (x.kind === 'landing' && x.outline !== 'auto' && Math.abs(k - g.zone) === 1)
      return { ...x, outline: followEdge(x.outline, r.edge, r.v, g.kind === 'left' || g.kind === 'right') };
    return x;
  });
}
