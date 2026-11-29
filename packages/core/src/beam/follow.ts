// Navázaný přepočet umístění trámů po každém příkazu (požadavek uživatele 2026-11-28; jako vázané desky):
// pozednice na zdi sleduje posun a výšku zdi, vaznice pod krokvemi sleduje rovinu střechy, pásek sloupek
// a vaznici, kleština a výměna krokve (2026-11-29). Zmizí-li hostitel, umístění se zruší a trám zůstane, kde
// je (ruční prvek). Pásek visí na vaznici, která sama sleduje střechu – přepočet proto běží, dokud se něco mění.
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { beamSection } from './geometry.ts';
import { memberAxis } from './members.ts';
import { underRoofZ, wallPlateAxis } from './place.ts';
import type { Beam } from './types.ts';

const same = (a: Beam['start'], b: Beam['start']) =>
  Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05 && Math.abs(a.z - b.z) < 0.05;

/** Trám na nové ose; null = beze změny. */
const onAxis = (b: Beam, s: Beam['start'], e: Beam['start']): Beam | null =>
  same(s, b.start) && same(e, b.end) ? null : { ...b, start: s, end: e };

function placed(m: Model, b: Beam): Beam | null {
  const p = b.place;
  if (!p) return null;
  const member = memberAxis(m, b);
  if (member === 'missing') return dropPlace(b);
  if (member !== null) return typeof member === 'string' ? null : onAxis(b, member.start, member.end);
  const { width, height } = beamSection(m, b);
  // Osa podle zarovnání: spodní líc na koruně zdi, horní líc pod krokvemi.
  const lift = { bottom: 0, center: height / 2, top: height }[b.vAlign];
  if (p.kind === 'wall') {
    const ax = wallPlateAxis(m, p.wallId, p.align, width, p.overhang ?? 0);
    if (!ax) return dropPlace(b);
    const up = (q: Beam['start']) => ({ ...q, z: q.z + lift });
    return onAxis(b, up(ax.start), up(ax.end));
  }
  if (p.kind !== 'underRoof') return null;
  const roofZ = underRoofZ(m, p.roofId, b.start, b.end, b.storeyId);
  if (roofZ === null) return dropPlace(b);
  const z = roofZ - (height - lift);
  if (Math.abs(z - b.start.z) < 0.05 && Math.abs(z - b.end.z) < 0.05) return null;
  return { ...b, start: { ...b.start, z }, end: { ...b.end, z } };
}

/** Trám bez uloženého umístění (hostitel zmizel nebo ruční úprava). */
export function dropPlace(b: Beam): Beam {
  const { place: _p, ...rest } = b;
  return rest;
}

/** Jeden průchod: trámy s umístěním, které se mají pohnout. */
function pass(m: Model): Model {
  const changed = Object.values(m.elements).flatMap((e) => {
    if (e.category !== 'beam' || !e.place) return [];
    const n = placed(m, e);
    return n ? [n] : [];
  });
  return changed.length ? putElements(m, changed) : m;
}

export function followBeamPlaces(before: Model, after: Model): Model {
  if (
    before.elements === after.elements &&
    before.storeys === after.storeys &&
    before.beamTypes === after.beamTypes
  )
    return after;
  // Řetěz střecha → vaznice → pásek: nejvýš tři průchody (dál se nic nevětví).
  let m = after;
  for (let i = 0; i < 3; i++) {
    const next = pass(m);
    if (next === m) break;
    m = next;
  }
  return m;
}
