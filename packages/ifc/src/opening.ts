// Otvor v IFC (plán stěn Z4): IfcOpeningElement s tělem = kvádr v místních souřadnicích stěny
// (x po stěně, y příčně, z od spodku stěny) a IfcRelVoidsElement ke stěně. Průchozí otvor jde přes celou
// tloušťku s přesahem 1 mm, nika (neprůchozí otvor, PredefinedType RECESS) jen do své hloubky.
import {
  openingAcross,
  openingLevels,
  openingsOf,
  openingVoid3d,
  openingSpan,
  pointAtStation,
  wallHeight,
  type Model,
  type Opening,
  type Vec2,
  type Wall,
} from '@bim-light/core';
import { meshFaceSet } from './brep.ts';
import { placement, placement3, point2, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { writeShadingVoid } from './shading.ts';
import { en, str, type Raw } from './step.ts';

const OVER = 1;

/** Otvor okna s obloukem, šikminou nebo ozubem ve skutečném tvaru; obdélník = null (stačí kvádr). */
function shapedBody(c: IfcContext, m: Model, o: Opening, wall: Wall, to: (p: Vec2) => [number, number]) {
  const solids = openingVoid3d(m, o, wall);
  if (!solids) return null;
  const items = solids.map((mesh) => meshFaceSet(c, localMesh(mesh, to), wallHeight(m, wall).bottom));
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Tessellation'), items]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Síť v místních souřadnicích stěny (z zůstává nad ±0,000). */
export const localMesh = (mesh: readonly number[], to: (p: Vec2) => [number, number]): number[] =>
  mesh.flatMap((x, i) => (i % 3 ? [] : [...to({ x, y: mesh[i + 1] ?? 0 }), mesh[i + 2] ?? 0]));

function body(c: IfcContext, m: Model, o: Opening, wall: Wall, to: (p: Vec2) => [number, number]): Raw {
  const real = shapedBody(c, m, o, wall, to);
  if (real) return real;
  const host = wall.path;
  const { s0, s1 } = openingSpan(o);
  const [a, b] = openingAcross(m, o);
  // Přesah jen ven z líce (u niky jen na její straně), aby výřez nenechal tenkou blánu.
  const overA = Math.sign(a - b) * OVER;
  const overB = o.kind === 'niche' ? 0 : Math.sign(b - a) * OVER;
  const lo = Math.min(a + overA, b + overB);
  const hi = Math.max(a + overA, b + overB);
  // U oblouku (Z5) je obrys výseč: hrany radiálně, líce po 16 dílcích oblouku (chyba ≪ přesah 1 mm).
  const n = host.kind === 'arc' && Math.abs(host.bulge) > 1e-9 ? 16 : 1;
  const st = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n);
  const quad = [
    ...st.map((s) => pointAtStation(host, s, lo)),
    ...[...st].reverse().map((s) => pointAtStation(host, s, hi)),
  ].map(to);
  const refs = quad.map(([x, y]) => point2(c.w, x, y));
  const loop = c.w.add('IfcPolyline', [[...refs, refs[0] as Raw]]);
  const profile = c.w.add('IfcArbitraryClosedProfileDef', [en('AREA'), null, loop]);
  // Stěna na skladbě podlahy sahá níž, až k nosné desce: parapet se měří od paty stěny, z od skutečného spodku.
  const lv = openingLevels(m, o, wall);
  const at = placement3(c, lv.bottom - wallHeight(m, wall).bottom);
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  const solid = c.w.add('IfcExtrudedAreaSolid', [profile, at, up, lv.top - lv.bottom]);
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('SweptSolid'), [solid]]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Zapsané otvory (id → entita, umístění) pro výplně (IfcRelFillsElement, window.ts). */
export type WrittenOpenings = Map<string, { entity: Raw; placement: Raw; to: (p: Vec2) => [number, number] }>;

/** Zapíše otvory stěny a jejich vztah ke stěně (IfcRelVoidsElement). */
export function writeOpenings(
  c: IfcContext,
  m: Model,
  w: Wall,
  wall: Raw,
  wallPlacement: Raw,
  to: (p: Vec2) => [number, number],
  written: WrittenOpenings,
): void {
  for (const o of openingsOf(m, w.id))
    // Otvor s výplní se počítá až jako okno / dveře (window.ts) – tady jen výřez ve stěně.
    guard(c, o.id, !o.fill, () => {
      const niche = o.kind === 'niche';
      const entity = c.w.add('IfcOpeningElement', [
        str(modelGlobalId(o.id)),
        null,
        str(niche ? 'Nika' : 'Otvor'),
        null,
        null,
        placement(c, wallPlacement, { x: 0, y: 0, z: 0 }),
        body(c, m, o, w, to),
        null,
        en(niche ? 'RECESS' : 'OPENING'),
      ]);
      c.w.add('IfcRelVoidsElement', [str(derivedGlobalId(`${o.id}/voids`)), null, null, null, wall, entity]);
      writeShadingVoid(c, m, o, wall, { placement: wallPlacement, to, bottom: wallHeight(m, w).bottom });
      written.set(o.id, { entity, placement: wallPlacement, to });
    });
}

/** Zápis otvoru v zachycení chyby; `count` = započítat mezi zapsané prvky. */
function guard(c: IfcContext, id: string, count: boolean, write: () => void): void {
  if (count) return c.report.attempt('opening', id, () => (write(), undefined));
  try {
    write();
  } catch (e) {
    c.report.skipped.push({ kind: 'opening', id, reason: e instanceof Error ? e.message : String(e) });
  }
}
