// Navázaný přepočet umístění trámů po každém příkazu (požadavek uživatele 2026-11-28; jako vázané desky):
// pozednice na zdi sleduje posun a výšku zdi, vaznice pod krokvemi sleduje rovinu střechy, pásek sloupek
// a vaznici, kleština a výměna krokve (2026-11-29). Zmizí-li hostitel, umístění se zruší a trám zůstane, kde
// je (ruční prvek). Pásek visí na vaznici, která sama sleduje střechu – přepočet proto běží, dokud se něco mění.
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { beamSection } from './geometry.ts';
import { memberAxis } from './members.ts';
import { underRoofZ, wallPlateAxis } from './place.ts';
import { realign } from './realign.ts';
import type { Beam } from './types.ts';

const same = (a: Beam['start'], b: Beam['start']) =>
  Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05 && Math.abs(a.z - b.z) < 0.05;

/** Trám na nové ose; null = beze změny. */
const onAxis = (b: Beam, s: Beam['start'], e: Beam['start']): Beam | null =>
  same(s, b.start) && same(e, b.end) ? null : { ...b, start: s, end: e };

/** Trám na ose spočítané pro výchozí zarovnání (`v`, střed šířky); jiné zarovnání osu posune, těleso ne. */
function aligned(m: Model, b: Beam, ax: Pick<Beam, 'start' | 'end'>, v: Beam['vAlign']): Beam | null {
  const r = realign(
    m,
    { ...b, start: ax.start, end: ax.end, vAlign: v, hAlign: 'center' },
    b.vAlign,
    b.hAlign,
  );
  return onAxis(b, r.start, r.end);
}

/** Výměna leží na osách krokví, proto přebírá zarovnání první z nich. */
function trimmerAlign(m: Model, b: Beam): Beam['vAlign'] {
  const a = b.place?.kind === 'trimmer' ? m.elements[b.place.rafterIds[0]] : undefined;
  return a?.category === 'beam' ? a.vAlign : 'bottom';
}

function placed(m: Model, b: Beam): Beam | null {
  const p = b.place;
  if (!p) return null;
  const member = memberAxis(m, b);
  if (member === 'missing') return dropPlace(b);
  if (member !== null) {
    if (typeof member === 'string') return null;
    const v = p.kind === 'trimmer' ? trimmerAlign(m, b) : 'center';
    return aligned(m, b, member, v);
  }
  const { width, height } = beamSection(m, b);
  if (p.kind === 'wall') {
    const ax = wallPlateAxis(m, p.wallId, p.align, width, p.overhang ?? 0);
    if (!ax) return dropPlace(b);
    return aligned(m, b, ax, 'bottom');
  }
  if (p.kind !== 'underRoof') return null;
  const roofZ = underRoofZ(m, p.roofId, b.start, b.end, b.storeyId);
  if (roofZ === null) return dropPlace(b);
  // Horní líc pod krokvemi.
  const z = roofZ - (height - { bottom: 0, center: height / 2, top: height }[b.vAlign]);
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

/** Cíl zakončení (prvek nebo střecha) ještě v modelu je? */
function cutTargetExists(m: Model, c: NonNullable<Beam['startCut']>): boolean {
  if (c.kind === 'element' || c.kind === 'miter') return !!m.elements[c.elementId];
  if (c.kind === 'roof' || c.kind === 'roofPlane') return m.elements[c.roofId]?.category === 'roof';
  return true;
}

/**
 * Zakončení konce, jehož cíl (prvek, střecha) zmizel, se zruší (revize 41-1, nález kontroly celistvosti):
 * geometrie se nemění – chybějící cíl se počítal jako kolmý řez – a v datech nezůstane odkaz do prázdna.
 * Stejné pravidlo jako u umístění trámu (zmizí-li hostitel, umístění se zruší).
 */
export function followBeamCuts(before: Model, after: Model): Model {
  if (before.elements === after.elements) return after;
  const changed: Beam[] = [];
  for (const e of Object.values(after.elements)) {
    if (e.category !== 'beam' || (!e.startCut && !e.endCut)) continue;
    const dropStart = !!e.startCut && !cutTargetExists(after, e.startCut);
    const dropEnd = !!e.endCut && !cutTargetExists(after, e.endCut);
    if (!dropStart && !dropEnd) continue;
    const { startCut, endCut, ...rest } = e;
    changed.push({
      ...rest,
      ...(startCut && !dropStart && { startCut }),
      ...(endCut && !dropEnd && { endCut }),
    });
  }
  return changed.length ? putElements(after, changed) : after;
}
