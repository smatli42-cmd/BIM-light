// Anotace schodiště po změně stopy a dělení (fronta K5a-1, K5b-1): odkazy kót a výškových kót se přečíslují
// podle polohy (zone-remap.ts), ruční úprava značky jde se svým ramenem. Co už nemá kam ukázat, zanikne
// s hláškou – nikdy potichu a nikdy na jiné hraně, podestě nebo rameni. Platí i pro zamčené (zámek drží
// hodnotu, ne odkaz do prázdna).
import { isOutlineRef, type Dimension, type DimRef } from '../dimension/types.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { flightZones } from './footprint.ts';
import { stairGeometryOf } from './geometry.ts';
import type { StairPlanMark } from './plan-mark.ts';
import type { Stair } from './types.ts';
import { stairRemap, type StairRemap } from './zone-remap.ts';

/** Číslo zóny nebo hrany, která už není – pročištění anotaci smaže. */
const GONE = -1;
type Remaps = ReadonlyMap<string, StairRemap>;

/** Záznamy, které existovaly před příkazem, s převedenými odkazy (nové už míří na novou stopu). */
function mapRecords<T extends { readonly id: string }>(
  rec: Readonly<Record<string, T>>,
  before: Readonly<Record<string, T>>,
  f: (x: T) => T,
): Readonly<Record<string, T>> {
  const changed = Object.values(rec).flatMap((x) => {
    if (!before[x.id]) return [];
    const y = f(x);
    return y === x ? [] : [[x.id, y] as const];
  });
  return changed.length ? { ...rec, ...Object.fromEntries(changed) } : rec;
}

function levelRef<R extends LevelRef | SectionDimRef>(maps: Remaps, r: R): R {
  const to = r.kind === 'stair' ? maps.get(r.stairId) : undefined;
  if (r.kind !== 'stair' || !to) return r;
  const zone = to.zone(r.zone) ?? GONE;
  return zone === r.zone ? r : { ...r, zone };
}

function dimRef(maps: Remaps, r: DimRef): DimRef {
  const to = isOutlineRef(r) && r.outline === 'stair' ? maps.get(r.ownerId) : undefined;
  if (!to || !isOutlineRef(r) || r.edge === undefined) return r;
  const edge = to.edge(r.edge) ?? GONE;
  return edge === r.edge ? r : { ...r, edge };
}

function dimension(maps: Remaps, d: Dimension): Dimension {
  if (d.kind === 'length') {
    const ref = dimRef(maps, d.ref);
    return ref === d.ref ? d : { ...d, ref };
  }
  if (d.kind !== 'linear') return d;
  const [a, b] = [dimRef(maps, d.refs[0]), dimRef(maps, d.refs[1])];
  return a === d.refs[0] && b === d.refs[1] ? d : { ...d, refs: [a, b] };
}

/** Popisy ramen přeložené na nové pořadí ramen (rameno = zóna stupňů v pořadí stopy). */
function moveLabels(old: Stair, next: Stair, mark: StairPlanMark, map: StairRemap): StairPlanMark {
  if (!mark.labels) return mark;
  const [from, to] = [flightZones(old.footprint), flightZones(next.footprint)];
  const labels = Object.fromEntries(
    Object.entries(mark.labels).flatMap(([k, e]) => {
      const z = from[Number(k)];
      const run = z ? to.findIndex((f) => f.zone === map.zone(z.zone)) : -1;
      return run < 0 ? [] : [[String(run), e]];
    }),
  );
  const { labels: _l, ...rest } = mark;
  return Object.keys(labels).length ? { ...rest, labels } : rest;
}

/** Úprava bez zlomu na stupni, který schodiště už nemá (nepostavitelné schodiště ji nechá na opravu). */
function keepStep(m: Model, s: Stair, mark: StairPlanMark): StairPlanMark {
  if (mark.breakStep === undefined) return mark;
  const g = stairGeometryOf(m, s);
  if (typeof g === 'string' || g.layout.treads.some((t) => t.number === mark.breakStep)) return mark;
  const { breakStep: _b, ...rest } = mark;
  return rest;
}

const labelCount = (m: StairPlanMark | undefined) => Object.keys(m?.labels ?? {}).length;

function followMark(before: Model, m: Model, s: Stair, map: StairRemap | undefined, notes?: string[]): Stair {
  const [old, mark] = [before.stairs[s.id], s.planMark];
  if (!old || !mark) return s;
  const moved = map && old.planMark === mark ? moveLabels(old, s, mark, map) : mark;
  const next = keepStep(m, s, moved);
  if (next === mark) return s;
  if (next.breakStep === undefined && mark.breakStep !== undefined)
    notes?.push(
      `Schodiště: stupeň ${mark.breakStep} už není – zlom v půdorysu je zase podle výšky řezu pohledu.`,
    );
  if (labelCount(next) < labelCount(mark))
    notes?.push('Schodiště: rameno zaniklo i s ručním posunem svého popisu.');
  const { planMark: _m, ...rest } = s;
  const { locked: _l, ...edits } = next;
  return Object.keys(edits).length ? { ...rest, planMark: next } : rest;
}

/** Přečísluje anotace schodišť, kterým příkaz změnil stopu, a úpravy značky podle nových stupňů. */
export function remapStairAnnotations(before: Model, m: Model, notes?: string[]): Model {
  const maps = new Map<string, StairRemap>();
  for (const s of Object.values(m.stairs)) {
    const old = before.stairs[s.id];
    if (old && old.footprint !== s.footprint) maps.set(s.id, stairRemap(before, old, m, s));
  }
  const stairs = mapRecords(m.stairs, before.stairs, (s) => followMark(before, m, s, maps.get(s.id), notes));
  if (!maps.size) return stairs === m.stairs ? m : { ...m, stairs };
  const dimensions = mapRecords(m.dimensions, before.dimensions, (d) => dimension(maps, d));
  const level = <T extends { readonly id: string; readonly ref: LevelRef }>(d: T): T => {
    const ref = levelRef(maps, d.ref);
    return ref === d.ref ? d : { ...d, ref };
  };
  const levelDims = mapRecords(m.levelDims, before.levelDims, level);
  const planLevelDims = mapRecords(m.planLevelDims, before.planLevelDims, level);
  const sectionDims = mapRecords(m.sectionDims, before.sectionDims, (d) => {
    const [a, b] = [levelRef(maps, d.a), levelRef(maps, d.b)];
    return a === d.a && b === d.b ? d : { ...d, a, b };
  });
  return { ...m, stairs, dimensions, levelDims, planLevelDims, sectionDims };
}
