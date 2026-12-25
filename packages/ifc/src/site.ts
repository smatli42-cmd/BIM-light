// Pozemek v IFC (návrh terénu kap. 4): rostlý terén = IfcGeographicElement TERRAIN v IfcSite s trojúhelníkovou
// sítí, parcela = dílčí IfcSite s číslem (LandTitleNumber), obrysem a výměrou. Souřadnice jsou ve stavbě
// (mm od ±0,000), polohu v S-JTSK nese georef.ts. Vlastníci parcel se nezapisují.
import {
  isPlaced,
  jtskToLocal,
  polygonsArea,
  terrainShape,
  type Model,
  type Parcel,
  type ParcelRole,
  type SiteOrigin,
  type Terrain,
  type Vec2,
} from '@bim-light/core';
import { faceSet } from './brep.ts';
import { writeUtilities } from './utilities.ts';
import { placement, point2, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { areaProp, quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
import type { SiteRefs } from './spatial.ts';
import { DERIVED, en, str, type Raw } from './step.ts';

const ROLE: Record<ParcelRole, string> = {
  subject: 'řešený pozemek',
  affected: 'dotčený pozemek',
  neighbour: 'sousední pozemek',
};
const NO_PLACE = 'projekt nemá polohu v S-JTSK';

/** Povinné uvedení zdroje dat ČÚZK (stejné znění jako na situaci). */
const credit = (list: readonly { origin: SiteOrigin; fetched?: string }[]): Raw | null => {
  const own = list.filter((x) => x.origin === 'cuzk');
  if (!own.length) return null;
  const years = [...new Set(own.flatMap((x) => (x.fetched ? [x.fetched.slice(0, 4)] : [])))].sort();
  return str(['Podklad: ČÚZK', ...years, 'CC BY 4.0', 'upraveno'].join(', '));
};

/** Povrch celého terénu bez vynechaného místa pro dům: vrcholy jednou (0,001 mm) a trojúhelníky s indexy od 1. */
function surface(m: Model): { points: [number, number, number][]; triangles: number[][] } {
  const site = m.site;
  if (!site) return { points: [], triangles: [] };
  const whole = { places: [], planes: [], zMin: -Infinity, zMax: Infinity, interval: 1e9, major: 1 };
  // Parcely stranou: jejich čáry po povrchu export nepotřebuje.
  const { top } = terrainShape({ site: { ...site, parcels: [] }, georef: m.project.georef, ...whole });
  const points: [number, number, number][] = [];
  const known = new Map<string, number>();
  const r = (i: number) => Math.round((top[i] as number) * 1000) / 1000;
  const at = (i: number): number => {
    const p: [number, number, number] = [r(i), r(i + 1), r(i + 2)];
    const key = p.join();
    const hit = known.get(key);
    if (hit !== undefined) return hit;
    known.set(key, points.push(p));
    return points.length;
  };
  const triangles: number[][] = [];
  for (let i = 0; i + 8 < top.length; i += 9) {
    const t = [at(i), at(i + 3), at(i + 6)];
    if (new Set(t).size === 3) triangles.push(t);
  }
  return { points, triangles };
}

function writeTerrain(c: IfcContext, m: Model, t: Terrain, site: SiteRefs): string | undefined {
  const { points, triangles } = surface(m);
  if (!triangles.length) return 'terén nemá žádné výšky';
  const mesh = faceSet(c, points, triangles, false);
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Tessellation'), [mesh]]);
  const entity = c.w.add('IfcGeographicElement', [
    str(modelGlobalId(t.id)),
    null,
    str('Rostlý terén'),
    credit(t.sources),
    str('Rostlý terén'),
    placement(c, site.placement, { x: 0, y: 0, z: 0 }),
    c.w.add('IfcProductDefinitionShape', [null, null, [rep]]),
    null,
    en('TERRAIN'),
  ]);
  writeProps(c, `${t.id}/pset`, entity, 'BIMlight_TerrainCommon', [statusProp(c, t.status)]);
  const gid = str(derivedGlobalId(`${t.id}/contains`));
  c.w.add('IfcRelContainedInSpatialStructure', [gid, null, null, null, [entity], site.site]);
  return undefined;
}

const length = (r: readonly Vec2[]) =>
  r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return s + Math.hypot(q.x - p.x, q.y - p.y);
  }, 0);

/** Obrys parcely v půdorysu jako křivky (první vnější, další díry). */
function footprint(c: IfcContext, plan: Raw, rings: readonly (readonly Vec2[])[]): Raw {
  const curves = rings.map((ring) => {
    const pts = ring.map((p) => point2(c.w, p.x, p.y));
    return c.w.add('IfcPolyline', [[...pts, pts[0] as Raw]]);
  });
  const set = c.w.add('IfcGeometricCurveSet', [curves]);
  const rep = c.w.add('IfcShapeRepresentation', [plan, str('FootPrint'), str('GeometricCurveSet'), [set]]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

function writeParcel(c: IfcContext, m: Model, p: Parcel, site: SiteRefs, plan: Raw): Raw {
  const rings = p.rings.map((r) => r.map((q) => jtskToLocal(m.project.georef, q)));
  const [outer = [], ...holes] = rings;
  const entity = c.w.add('IfcSite', [
    str(modelGlobalId(p.id)),
    null,
    str(`Parcela ${p.number}`),
    credit([p]),
    p.role ? str(ROLE[p.role]) : null,
    placement(c, site.placement, { x: 0, y: 0, z: 0 }),
    footprint(c, plan, rings),
    null,
    en('PARTIAL'),
    null,
    null,
    null,
    str(p.number),
    null,
  ]);
  writeProps(c, `${p.id}/pset`, entity, 'BIMlight_Parcel', [
    ...textProp(c, 'ParcelNumber', p.number),
    ...textProp(c, 'CadastralAreaCode', String(p.cadastre), 'IFCIDENTIFIER'),
    ...areaProp(c, 'CadastralArea', p.areaM2),
    ...textProp(c, 'Role', p.role && ROLE[p.role]),
  ]);
  writeQuantities(c, `${p.id}/qto`, entity, 'Qto_SiteBaseQuantities', [
    quantity(c, 'Length', 'GrossPerimeter', length(outer)),
    quantity(c, 'Area', 'GrossArea', polygonsArea([{ outer, holes }]) / 1e6),
  ]);
  return entity;
}

function writeParcels(c: IfcContext, m: Model, parcels: readonly Parcel[], site: SiteRefs): void {
  if (!parcels.length) return;
  const placed = isPlaced(m.project.georef);
  const plan = c.w.add('IfcGeometricRepresentationSubContext', [
    ...[str('FootPrint'), str('Model')],
    ...Array<Raw>(4).fill(DERIVED),
    c.model,
    null,
    en('PLAN_VIEW'),
    null,
  ]);
  const made: Raw[] = [];
  for (const p of parcels)
    c.report.attempt('parcel', p.id, () => {
      if (!placed) return NO_PLACE;
      made.push(writeParcel(c, m, p, site, plan));
    });
  if (!made.length) return;
  const gid = str(derivedGlobalId(`${m.site?.id}/parcels`));
  c.w.add('IfcRelAggregates', [gid, null, null, null, site.site, made]);
}

/** Zapíše terén a parcely pozemku; letecké snímky do IFC nepatří a zpráva je spočítá. */
export function writeSiteContent(c: IfcContext, m: Model, site: SiteRefs): void {
  const { terrain, parcels = [], images = [] } = m.site ?? {};
  if (terrain)
    c.report.attempt('terrain', terrain.id, () =>
      isPlaced(m.project.georef) ? writeTerrain(c, m, terrain, site) : NO_PLACE,
    );
  writeParcels(c, m, parcels, site);
  writeUtilities(c, m, site);
  for (const i of images)
    c.report.omitted.push({ kind: 'siteImage', id: i.id, reason: i.kind ? 'obrázek mapy je jen podklad' : 'letecký snímek je jen podklad' }); // prettier-ignore
}
