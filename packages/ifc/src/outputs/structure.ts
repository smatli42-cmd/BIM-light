// Kontrola výstupů (revize 2026-12-29): stavba souboru IFC – každý prvek má právě jednoho rodiče, nejvýš jeden typ a jeden
// materiál, stavební prvek má uzavřené těleso s objemem, zapsaný objem (Qto) sedí s tělesem a výšky podlaží s modelem.
import { allWalls, openingLevels, openingsOf, wallQuantities, type Model } from '@bim-light/core';
import { derivedGlobalId, modelGlobalId } from '../guid.ts';
import { parseStep, type StepEntity, type StepValue } from './schema.ts';
import type { Reader } from './volumes.ts';

const refs = (v: StepValue | undefined): string[] =>
  v?.k === 'ref' ? [v.id] : v?.k === 'list' ? v.v.flatMap(refs) : [];

/** Vztahy: název → (pořadí dětí, jak se vztah jmenuje v hlášce). */
const PARENTS: Readonly<Record<string, readonly [number, string]>> = {
  IFCRELCONTAINEDINSPATIALSTRUCTURE: [4, 'podlaží'],
  IFCRELAGGREGATES: [5, 'část'],
  IFCRELVOIDSELEMENT: [5, 'otvor'],
  IFCRELNESTS: [5, 'vnořený'],
};
const SOLID = /^IFC(WALL|SLAB|BEAM|FOOTING|COVERING|DOOR|WINDOW|SPACE|MEMBER|STAIRFLIGHT|FURNITURE)$/;

interface File {
  readonly entities: readonly StepEntity[];
  readonly byId: ReadonlyMap<string, StepEntity>;
  /** Prvky s umístěním. */
  readonly products: readonly StepEntity[];
  readonly globalId: ReadonlyMap<string, string>;
  readonly quantityName: ReadonlyMap<string, string>;
}

function fileOf(text: string): File {
  const entities = parseStep(text);
  const byId = new Map(entities.map((e) => [e.id, e]));
  const placed = (e: StepEntity) => byId.get(refs(e.args[5])[0] ?? '')?.name === 'IFCLOCALPLACEMENT';
  const pairs = (re: RegExp) => new Map([...text.matchAll(re)].map((x) => [x[1] ?? '', x[2] ?? '']));
  return {
    entities,
    byId,
    products: entities.filter((e) => placed(e)),
    globalId: pairs(/^#(\d+)=IFC\w+\('([0-9A-Za-z_$]{22})',/gm),
    quantityName: pairs(/^#(\d+)=IFCQUANTITY\w+\('(\w+)'/gm),
  };
}

/** Kolikrát je prvek dítětem vztahu dané skupiny. */
function counts(f: File, rel: (e: StepEntity) => readonly string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of f.entities) for (const id of rel(e)) out.set(id, (out.get(id) ?? 0) + 1);
  return out;
}

function relationProblems(f: File, name: (e: StepEntity) => string): string[] {
  const parents = counts(f, (e) => refs(e.args[PARENTS[e.name]?.[0] ?? -1]));
  const single = (rel: string) => counts(f, (e) => (e.name === rel ? refs(e.args[4]) : []));
  const [types, materials] = [single('IFCRELDEFINESBYTYPE'), single('IFCRELASSOCIATESMATERIAL')];
  return f.products.flatMap((e) => [
    ...(parents.get(e.id) === 1 ? [] : [`${name(e)}: rodičů ${parents.get(e.id) ?? 0}`]),
    ...((types.get(e.id) ?? 0) > 1 ? [`${name(e)}: typů ${types.get(e.id)}`] : []),
    ...((materials.get(e.id) ?? 0) > 1 ? [`${name(e)}: materiálů ${materials.get(e.id)}`] : []),
  ]);
}

/** Zapsaný čistý objem prvku (Qto … NetVolume, m³). */
function netVolumes(f: File): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of f.entities) {
    const set = e.name === 'IFCRELDEFINESBYPROPERTIES' ? f.byId.get(refs(e.args[5])[0] ?? '') : undefined;
    if (set?.name !== 'IFCELEMENTQUANTITY') continue;
    const q = refs(set.args[5]).find((id) => f.quantityName.get(id) === 'NetVolume');
    const v = q && f.byId.get(q)?.args[3];
    if (v && v.k === 'num') for (const id of refs(e.args[4])) out.set(id, v.v);
  }
  return out;
}

/**
 * Výška výplně ve stěně (nad ±0,000) proti otvoru v modelu: okno ani dveře nesmí ležet mimo svůj otvor. Rezerva
 * 100 mm = parapetní deska, práh a kování; posun o skladbu podlahy je větší.
 */
function fillLevelProblems(m: Model, ids: ReadonlyMap<string, string>, ifc: ReturnType<Reader>): string[] {
  return allWalls(m).flatMap((w) =>
    openingsOf(m, w.id).flatMap((o) => {
      const id = o.fill && ids.get(derivedGlobalId(`${o.id}/fill`));
      if (!id) return [];
      const [, , z0, , , z1] = ifc.body(Number(id)).box;
      const lv = openingLevels(m, o, w);
      if (!Number.isFinite(z0) || (z0 > lv.bottom - 100 && z1 < lv.top + 100)) return [];
      return [`výplň ${o.id}: ${z0.toFixed(0)}–${z1.toFixed(0)}, otvor ${lv.bottom}–${lv.top}`];
    }),
  );
}

/** Nesrovnalosti souboru IFC; `spaceSlack` = povolený rozdíl objemu místnosti (vzduch nad předstěnou, trámy pod stropem). */
export function structureProblems(m: Model, text: string, read: Reader, spaceSlack = 0.005): string[] {
  const f = fileOf(text);
  const name = (e: StepEntity) => `${e.name} ${f.globalId.get(e.id) ?? e.id}`;
  const out = relationProblems(f, name);
  const ids = new Map([...f.globalId].map(([id, gid]) => [gid, id]));
  for (const s of Object.values(m.storeys)) {
    const z = f.byId.get(ids.get(modelGlobalId(s.id)) ?? '')?.args[9];
    if (z?.k !== 'num' || Math.abs(z.v - s.elevation) > 0.01) out.push(`podlaží ${s.name}: výška`);
  }
  const ifc = read(text);
  const net = netVolumes(f);
  out.push(...fillLevelProblems(m, ids, ifc));
  // Stěna pohlcená sousedy nebo celá nad střechou má jen osu; ve výkazu má nulu.
  const empty = allWalls(m).filter((w) => wallQuantities(m, w, 0).volume === 0);
  const gone = new Set(empty.map((w) => modelGlobalId(w.id)));
  for (const e of f.products) {
    if (!SOLID.test(e.name) || e.args[6]?.k !== 'ref') continue;
    const v = ifc.body(Number(e.id)).volume / 1e9;
    const want = net.get(e.id);
    const slack = e.name === 'IFCSPACE' ? spaceSlack : 0.005;
    if (!(v > 0)) {
      if (!gone.has(f.globalId.get(e.id) ?? '')) out.push(`${name(e)}: těleso bez objemu`);
    } else if (want !== undefined && Math.abs(want - v) > 0.005 + slack * v)
      out.push(`${name(e)}: NetVolume ${want.toFixed(3)} × těleso ${v.toFixed(3)}`);
  }
  ifc.close();
  return out;
}
