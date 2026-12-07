// Dotazy na skladbu schodiště (K2): knihovna skladeb a spočítané díly schodiště – parametry dílu, počet těles,
// objem, délka pásů po sklonu, počet stupnic a podstupnic. AI vidí totéž co info box (základ 15).
import { S } from '../commands/schema.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import { stairTypeUsage } from '../stair/library.ts';
import { stringerLats } from '../stair/parts/frame.ts';
import { STAIR_ASSEMBLY_LIBRARY } from '../stair/parts/library.ts';
import { onFlight, STAIR_PART_KIND_NAMES, type StairPart } from '../stair/parts/types.ts';
import { edgeStation } from '../stair/run-steps.ts';
import { stairSolids, type StairSolid } from '../stair/solids.ts';
import { stairOf } from '../commands/stair/shared.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Objem konvexního tělesa (mm³) z trojúhelníků stěn. */
export function solidVolume(s: StairSolid): number {
  let v = 0;
  for (const f of s.faces) {
    const a = f[0] as Vec3;
    for (let i = 1; i + 1 < f.length; i++) {
      const b = f[i] as Vec3;
      const c = f[i + 1] as Vec3;
      v += a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x);
    }
  }
  return Math.abs(v) / 6;
}

/** Délka jednoho pásu schodnice po sklonu přes ramena, na kterých je (mm). */
function stringerLength(g: StairGeometry, p: StairPart): number {
  return g.layout.runs
    .filter((r) => onFlight(p, r.index) && !r.winders)
    .reduce((a, r) => a + Math.hypot(edgeStation(r, r.treads) - edgeStation(r, 0), r.zEnd - r.zStart), 0);
}

function partInfo(g: StairGeometry, p: StairPart, solids: readonly StairSolid[]) {
  const own = solids.filter((s) => s.partId === p.id);
  const runs = (word: string) =>
    new Set(own.filter((s) => s.key.startsWith('run:') && s.key.includes(`:${word}:`)).map((s) => s.key))
      .size;
  const extra =
    p.kind === 'stringer'
      ? { lines: stringerLats(p, g.layout.runs[0]?.width ?? 0).length, length: r1(stringerLength(g, p)) }
      : p.kind === 'tread'
        ? { treads: runs('tread') }
        : p.kind === 'riser'
          ? { risers: runs('riser') }
          : {};
  return {
    ...p,
    kindName: STAIR_PART_KIND_NAMES[p.kind],
    pieces: own.length,
    volume: Math.round(own.reduce((a, s) => a + solidVolume(s), 0) / 1e6) / 1000,
    ...extra,
  };
}

export const stairPartsQuery = defineQuery<{ stairId: string; part?: string }, unknown>({
  name: 'stair.parts',
  label: 'Díly schodiště',
  description:
    'Skladba schodiště stairId: typeId, shared = typ má víc schodišť (stair.setAssembly / setPart ho pak zkopíruje), ' +
    'assembly {key, name} (null = dosavadní konstrukce structure), parts = díly s parametry (id, kind, materialId, ' +
    'rozměry, foot / head = zakončení) a spočítané pieces (počet těles), volume (m³), u schodnice lines (pásů) ' +
    'a length (délka pásu po sklonu, mm), u stupnic treads, u podstupnic risers; part = jen jeden díl. ' +
    'error = proč nejde spočítat.',
  group: 'Schodiště',
  params: S.object({ stairId: S.id, part: { type: 'string', description: 'jen díl s tímto klíčem' } }, [
    'stairId',
  ]),
  examples: [{ stairId: 'STAIR_ID' }, { stairId: 'STAIR_ID', part: 'stringer' }],
  run(m: Model, p) {
    const s = stairOf(m, p.stairId);
    const g = stairGeometry(m, s);
    const t = m.stairTypes[s.typeId];
    const base = { stairId: s.id, typeId: s.typeId, shared: stairTypeUsage(m, s.typeId) > 1 };
    if (typeof g === 'string') return { ...base, error: g };
    const asm = t?.assembly ?? null;
    const solids = stairSolids(g);
    return {
      ...base,
      structure: g.type.structure,
      assembly: asm && { key: asm.key, name: asm.name },
      parts: (asm?.parts ?? []).filter((x) => !p.part || x.id === p.part).map((x) => partInfo(g, x, solids)),
    };
  },
});

export const stairAssemblyLibrary = defineQuery<{ key?: string }, unknown>({
  name: 'stairAssembly.library',
  label: 'Knihovna skladeb schodiště',
  description:
    'Skladby schodiště v knihovně (pro stair.setAssembly from): key, name, description a díly (id, kind, rozměry, ' +
    'materiál jako klíč knihovny materiálů); key = jen jedna skladba.',
  group: 'Schodiště',
  params: S.object({ key: { type: 'string', description: 'klíč skladby' } }, []),
  examples: [{}, { key: 'stredove-pasy' }],
  run: (_m, p) =>
    STAIR_ASSEMBLY_LIBRARY.filter((a) => !p.key || a.key === p.key).map((a) => ({
      ...a,
      parts: a.parts.map((x) => ({ ...x })),
    })),
});
