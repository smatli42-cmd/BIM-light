// Oprava úrovně podlaží beze změny stavby (nález 2026-12-22, tlačítko „Nastavit výšku podlaží“ u trámu mimo
// podlaží; Revit / Archicad: změna domovského podlaží se zachováním výšky): podlaží dostane novou úroveň,
// ostatní podlaží stojí a konstrukce podlaží zůstanou ve skutečné výšce – o rozdíl se změní jejich výška nad
// podlažím. Vršky „podlaží + N“ se navážou na totéž podlaží jako dřív, i když se pořadí podlaží změní.
// Místnosti a vybavení se měří od podlahy: podlaží s nimi má úroveň skutečnou a takto se neopravuje.
import type { Beam, BeamPlace } from '../../beam/types.ts';
import { DORMER_LIMITS } from '../../dormer/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { HeightBinding, HeightTop } from '../../model/height.ts';
import { resolveHeight } from '../../model/height.ts';
import { storeyLevel, storeyStack } from '../../model/storeys.ts';
import type { Element, Model, Storey } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { frameBeams, generateFrame } from '../../roof-frame/generate.ts';
import { trussSettings } from '../../roof-frame/truss-settings.ts';
import type { RoofFrame } from '../../roof-frame/types.ts';
import { storeyFixProblem } from '../../model/storey-use.ts';
import { fail } from '../types.ts';

const EPS = 0.01;

/** Vršek ve stejné skutečné výšce: „podlaží + N“ dál míří na totéž podlaží, jinak pevná výška. */
function keptTop(before: Model, after: Model, was: HeightBinding, baseOffset: number): HeightTop {
  const top = was.top;
  if (top.kind !== 'storey') return top;
  const abs = resolveHeight(before, was);
  const old = storeyStack(before, was.baseStoreyId);
  const now = storeyStack(after, was.baseStoreyId);
  const target = old.stack[old.index + top.storeys];
  const n = (target ? now.stack.findIndex((s) => s.id === target.id) : now.stack.length) - now.index;
  const level = n < 0 ? null : storeyLevel(after, was.baseStoreyId, n);
  const bottom = (after.storeys[was.baseStoreyId]?.elevation ?? 0) + baseOffset;
  const offset = abs.top - (level ?? 0);
  if (level === null || (n === 0 && offset <= 0)) return { kind: 'height', value: abs.top - bottom };
  if (n === top.storeys && Math.abs(offset - top.offset) < EPS) return top;
  return { kind: 'storey', storeys: n, offset };
}

function keptBinding(before: Model, after: Model, h: HeightBinding, storeyId: Id, d: number): HeightBinding {
  const baseOffset = h.baseStoreyId === storeyId ? h.baseOffset - d : h.baseOffset;
  const top = keptTop(before, after, h, baseOffset);
  return top === h.top && baseOffset === h.baseOffset ? h : { ...h, baseOffset, top };
}

function keptPlace(p: BeamPlace, d: number): BeamPlace {
  if (p.kind === 'brace') return { ...p, footHeight: p.footHeight - d };
  return p.kind === 'collar' ? { ...p, z: p.z - d } : p;
}

const keptBeam = (b: Beam, d: number): Beam => ({
  ...b,
  start: { ...b.start, z: b.start.z - d },
  end: { ...b.end, z: b.end.z - d },
  ...(b.place && { place: keptPlace(b.place, d) }),
});

/** Prvek podlaží o `d` níž vůči podlaží. */
function lowered(e: Element, d: number): Element {
  if (e.category === 'beam') return keptBeam(e, d);
  if (e.category === 'slab') return { ...e, topOffset: e.topOffset - d };
  return e.category === 'roof' ? { ...e, refOffset: e.refOffset - d } : e;
}

const mapValues = <T>(rec: Readonly<Record<Id, T>>, fn: (x: T) => T): Record<Id, T> =>
  Object.fromEntries(Object.entries(rec).map(([k, x]) => [k, fn(x)]));

/** Výška dílu krovu nad podlahou; díl pod novou podlahou zůstane (záporná), nepoužitá hodnota se dorovná na 0. */
const keptLevel = (z: number, used: boolean): number => (used ? z : Math.max(0, z));

/** Spodek čela vikýře v líci fasády nad novou podlahou; mimo meze by vikýř dál nešel upravit. */
export function keptFrontBase(z: number): number {
  const [lo, hi] = DORMER_LIMITS.frontBase;
  if (z < lo || z > hi)
    fail('invalid', `Čelo vikýře by začínalo ${Math.round(z)} mm od nové podlahy (jde ${lo} až ${hi})`);
  return z;
}

/** Krov, jehož podlaží je o `d` výš: výšky dílů nad podlažím klesnou, skutečné zůstanou. */
export function keptFrame(f: RoofFrame, d: number): RoofFrame {
  const t = trussSettings(f.settings);
  const levels = {
    purlinHeight: keptLevel(t.purlinHeight - d, true),
    lowerCollarHeight: keptLevel(t.lowerCollarHeight - d, t.lowerCollars),
    braceHeight: keptLevel(t.braceHeight - d, t.braces),
  };
  const collarHeight = keptLevel(f.settings.collarHeight - d, f.settings.collars);
  return { ...f, settings: { ...f.settings, collarHeight, ...(t.trusses && levels) } };
}

/** Prvky, schodiště, zábradlí, střešní okna a nastavení krovů a vikýřů ve stejné skutečné výšce. */
function keepLevels(before: Model, m: Model, storeyId: Id, d: number): Model {
  const height = (h: HeightBinding) => keptBinding(before, m, h, storeyId, d);
  const onStorey = (roofId: Id) => before.elements[roofId]?.storeyId === storeyId;
  return {
    ...m,
    elements: mapValues(m.elements, (e) => {
      if (e.category === 'wall') {
        const h = height(e.height);
        return h === e.height ? e : { ...e, height: h };
      }
      return e.storeyId === storeyId ? lowered(e, d) : e;
    }),
    stairs: mapValues(m.stairs, (s) => {
      const h = height(s.height);
      return h === s.height ? s : { ...s, height: h };
    }),
    rooms: mapValues(m.rooms, (r) => {
      const baseOffset = r.floorOffset ?? 0;
      const top = keptTop(before, m, { baseStoreyId: r.storeyId, baseOffset, top: r.top }, baseOffset);
      return top === r.top ? r : { ...r, top };
    }),
    railings: mapValues(m.railings, (r) =>
      r.storeyId === storeyId ? { ...r, baseOffset: r.baseOffset - d } : r,
    ),
    slabOpenings: mapValues(m.slabOpenings, (o) =>
      o.roofPlace && o.storeyId === storeyId
        ? { ...o, roofPlace: { ...o.roofPlace, sill: o.roofPlace.sill - d } }
        : o,
    ),
    dormers: mapValues(m.dormers, (x) =>
      onStorey(x.roofId) && x.settings.front === 'facade'
        ? { ...x, settings: { ...x.settings, frontBase: keptFrontBase(x.settings.frontBase - d) } }
        : x,
    ),
    roofFrames: mapValues(m.roofFrames, (f) => {
      return onStorey(f.roofId) ? keptFrame(f, d) : f;
    }),
  };
}

const sameAxis = (a: Beam, b: Element | undefined) =>
  b?.category === 'beam' &&
  (['start', 'end'] as const).every((k) =>
    (['x', 'y', 'z'] as const).every((c) => Math.abs(a[k][c] - b[k][c]) < 0.1),
  );

/**
 * Trámy generátoru, které stojí na podlaze (sloupky plných vazeb a co na nich visí), by generátor na nové
 * úrovni postavil jinak – zamknou se, aby zůstaly na místě; „Vrátit generátoru“ je postaví na novou podlahu.
 */
function lockMoved(m: Model, storeyId: Id, newId: IdGenerator): Model {
  let out = m;
  for (const f of Object.values(m.roofFrames)) {
    if (m.elements[f.roofId]?.storeyId !== storeyId) continue;
    const built = generateFrame(m, f, newId);
    const moved = frameBeams(m, f.id).filter(
      (b) => b.generator && !b.generator.locked && !sameAxis(b, built.elements[b.id]),
    );
    out = putElements(
      out,
      moved.map((b) => (b.generator ? { ...b, generator: { ...b.generator, locked: true } } : b)),
    );
  }
  return out;
}

/** Podlaží s novou úrovní; navazovalo-li na sousední podlaží a pořadí zůstalo, navazuje dál. */
function restacked(m: Model, s: Storey, elevation: number, height?: number): Record<Id, Storey> {
  const { stack, index } = storeyStack(m, s.id);
  const [below, above] = [stack[index - 1], stack[index + 1]];
  const inOrder = (!below || elevation > below.elevation) && (!above || elevation < above.elevation);
  const touches = (a: Storey, b: Storey) => Math.abs(a.elevation + a.height - b.elevation) < EPS;
  const own = inOrder && above && touches(s, above) ? above.elevation - elevation : s.height;
  return {
    ...m.storeys,
    [s.id]: { ...s, elevation, height: height ?? own },
    ...(inOrder &&
      below &&
      touches(below, s) && { [below.id]: { ...below, height: elevation - below.elevation } }),
  };
}

/** Nová úroveň podlaží, konstrukce zůstanou ve skutečné výšce (storey.update s `keepElements`). */
export function relevelStorey(
  model: Model,
  s: Storey,
  elevation: number,
  height: number | undefined,
  newId: IdGenerator,
): Model {
  const problem = storeyFixProblem(model, s.id);
  if (problem) fail('invalid', problem);
  const next = { ...model, storeys: restacked(model, s, elevation, height) };
  return lockMoved(keepLevels(model, next, s.id, elevation - s.elevation), s.id, newId);
}
