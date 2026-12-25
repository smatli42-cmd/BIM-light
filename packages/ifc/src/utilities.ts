// Přípojky v IFC (navrh-situace kap. 7, S3): potrubí = IfcPipeSegment, kabel = IfcCableSegment, umístěné na pozemku. Osa
// leží v hloubce pod terénem, tělo se zapíše jen u známého průměru.
import {
  bandHalf,
  heightAtLocal,
  isPlaced,
  jtskToLocal,
  utilityLength,
  utilityName,
  zoneOf,
  type Model,
  type SiteUtility,
} from '@bim-light/core';
import { placement, point3, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
import type { SiteRefs } from './spatial.ts';
import { en, str, type Raw } from './step.ts';

const isCable = (u: SiteUtility) => u.kind === 'power' || u.kind === 'telecom';

/** Výška osy (mm od ±0,000): pod terénem, bez terénu pod ±0,000; neuvedená hloubka = na povrchu. */
function axis(c: IfcContext, m: Model, u: SiteUtility): Raw {
  const g = m.project.georef;
  const terrain = m.site?.terrain;
  const flat = u.points.map((q) => jtskToLocal(g, q));
  const heights = flat.map((p) => (terrain ? heightAtLocal(terrain, g, p) : null) ?? null);
  // Bod mimo terén vezme výšku nejbližšího bodu trasy na terénu, jinak by osa skočila o celý rozdíl výšek.
  const near = (i: number) =>
    heights
      .map((h, k) => ({ h, d: Math.abs(k - i) }))
      .filter((x) => x.h !== null)
      .sort((a, b) => a.d - b.d)[0]?.h ?? 0;
  const points = flat.map((p, i) => {
    const ground = heights[i] ?? near(i);
    return point3(c.w, p.x, p.y, ground - (u.depth ?? 0) * 1000 + (u.depth ? (u.dn ?? 0) / 2 : 0));
  });
  return c.w.add('IfcPolyline', [points]);
}

function shape(c: IfcContext, line: Raw, u: SiteUtility): Raw {
  const rep = (context: Raw, id: string, type: string, item: Raw) =>
    c.w.add('IfcShapeRepresentation', [context, str(id), str(type), [item]]);
  const tube = u.dn ? c.w.add('IfcSweptDiskSolid', [line, u.dn / 2, null, null, null]) : null;
  return c.w.add('IfcProductDefinitionShape', [
    null,
    null,
    [
      rep(c.axis, 'Axis', 'Curve3D', line),
      ...(tube ? [rep(c.body, 'Body', 'AdvancedSweptSolid', tube)] : []),
    ],
  ]);
}

function writeUtility(c: IfcContext, m: Model, u: SiteUtility, site: SiteRefs): Raw {
  const cable = isCable(u);
  const name = str(utilityName(u));
  const entity = c.w.add(cable ? 'IfcCableSegment' : 'IfcPipeSegment', [
    str(modelGlobalId(u.id)),
    null,
    name,
    null,
    name,
    placement(c, site.placement, { x: 0, y: 0, z: 0 }),
    shape(c, axis(c, m, u), u),
    null,
    en(cable ? 'CABLESEGMENT' : 'RIGIDSEGMENT'),
  ]);
  const { side, law } = zoneOf(u);
  const cz = (v: number) => String(v).replace('.', ',');
  writeProps(c, `${u.id}/pset`, entity, 'BIMlight_Utility', [
    statusProp(c, 'new'),
    ...textProp(c, 'NominalDiameter', u.dn ? `DN ${u.dn}` : undefined),
    ...textProp(c, 'Depth', u.depth === undefined ? undefined : `${cz(u.depth)} m`),
    ...textProp(
      c,
      'ProtectionZone',
      bandHalf(u) && side ? `${cz(side)} m na každou stranu, ${law}` : undefined,
    ),
  ]);
  const set = cable ? 'Qto_CableSegmentBaseQuantities' : 'Qto_PipeSegmentBaseQuantities';
  writeQuantities(c, `${u.id}/qto`, entity, set, [quantity(c, 'Length', 'Length', utilityLength(u) * 1000)]);
  return entity;
}

export function writeUtilities(c: IfcContext, m: Model, site: SiteRefs): void {
  const made: Raw[] = [];
  for (const u of m.site?.utilities ?? [])
    c.report.attempt('utility', u.id, () => {
      if (!isPlaced(m.project.georef)) return 'projekt nemá polohu v S-JTSK';
      made.push(writeUtility(c, m, u, site));
    });
  if (!made.length) return;
  const gid = str(derivedGlobalId(`${m.site?.id}/utilities`));
  c.w.add('IfcRelContainedInSpatialStructure', [gid, null, null, null, made, site.site]);
}
