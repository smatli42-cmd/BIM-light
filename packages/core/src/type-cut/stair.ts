// Typ schodiště na vzorovém rameni pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.6): rovné rameno, u typu
// s vřetenem celé vřetenové schodiště. Postaví se jednou z příkazů a typ se do kopie jen vloží; stupně, díly, řez
// i půdorys počítají stejné funkce jako výkres a 3D (základ 4). Řez je po dílech, aby šel každý zvýraznit.
import { vec } from '../geometry/index.ts';
import { planePolygon, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import type { SampleContext } from '../samples/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import { sectionFrame, type SectionFrame } from '../section/frame.ts';
import type { SectionRange } from '../section/types.ts';
import { allStairs, stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import { typeParts } from '../stair/parts/from-type.ts';
import { assemblyFromLibrary } from '../stair/parts/library.ts';
import { isLandingOnly, type StairPart } from '../stair/parts/types.ts';
import { stairSolids, type StairSolid } from '../stair/solids.ts';
import type { Stair, StairType } from '../stair/types.ts';
import { only } from './models.ts';
import { cutPart, type TypeCut, type TypeCutPart } from './types.ts';

const ID_PREFIX = 0xaa;
/** Šířka vzorového ramene (mm). */
export const STAIR_SAMPLE_WIDTH = 1000;
/** Kolik různých vzorů (stupňů a rozměrů) si náhled pamatuje. */
const KEEP = 12;

const built = new Map<string, Model>();

/** Schodiště vzoru; `spiral` = vřetenové kolem počátku. */
function sampleModel(t: StairType, risers: number, spiral: boolean): Model {
  const key = `${risers}/${t.riserMax}/${t.treadMin}${spiral ? '/v' : ''}`;
  const hit = built.get(key);
  if (hit) return hit;
  const build = (c: SampleContext) => {
    const [typeId = ''] = c.run(
      'stairType.create',
      spiral
        ? { assembly: 'vretenove', riserMax: t.riserMax }
        : { riserMax: t.riserMax, treadMin: t.treadMin },
    );
    const own = { storeyId: c.storeyId, typeId, height: risers * t.riserMax };
    if (spiral) c.run('stair.createPreset', { ...own, shape: 'spiral', origin: vec(0, 0), direction: 90 });
    else
      c.run('stair.create', {
        ...own,
        points: [vec(0, 0), vec((risers - 1) * t.treadMin, 0)],
        width: STAIR_SAMPLE_WIDTH,
      });
  };
  const sample = { key: `stair-${key}`, title: '', description: '', kind: 'scena' as const, date: '', build };
  const m = buildSample(sample, sequentialIds(ID_PREFIX));
  if (built.size >= KEEP) built.delete(built.keys().next().value as string);
  built.set(key, m);
  return m;
}

/** Skladba podlahy pod nástupem a výstupem (mm) pro díly „podle skladby“. */
export interface SampleFloors {
  readonly foot: number;
  readonly head: number;
}

export interface StairSample {
  readonly g: StairGeometry;
  readonly floors: SampleFloors;
  /** Materiály projektu a vzoru. */
  readonly materials: Model['materials'];
  /** Železobeton stropních desek vzoru. */
  readonly concrete: Id;
  readonly stair: Stair;
  readonly parts: readonly StairPart[];
  readonly spiral: boolean;
}

export const hasSpindle = (t: StairType): boolean => typeParts(t).some((p) => p.kind === 'member');

/** Vzorové schodiště s typem `t`. */
export function stairSample(
  project: Model,
  t: StairType,
  risers: number,
  floors: SampleFloors,
  spiral = false,
): StairSample {
  const base = sampleModel(t, risers, spiral);
  const stair: Stair = { ...only(allStairs(base), 'schodiště'), typeId: t.id };
  const model: Model = {
    ...base,
    materials: { ...base.materials, ...project.materials },
    stairTypes: { ...base.stairTypes, [t.id]: t },
    stairRules: { ...base.stairRules, ...project.stairRules },
  };
  const g = stairGeometry(model, stair);
  if (typeof g === 'string') throw new Error(`Náhled typu: ${g}`);
  const at = (depth: number) => ({ depth, slabId: '' });
  return {
    ...{ stair, floors, materials: model.materials },
    g: { ...g, floors: { foot: at(floors.foot), head: at(floors.head) } },
    concrete: assemblyFromLibrary(base, 'zb-deska')?.parts[0]?.materialId ?? '',
    parts: typeParts(t),
    spiral,
  };
}

/** Díl, ze kterého je těleso; u typu bez skladby se pozná z klíče tělesa. */
function partOf(s: StairSolid, parts: readonly StairPart[]): StairPart | undefined {
  if (s.partId) return parts.find((p) => p.id === s.partId);
  const kind = /:(stringer|frame)/.test(s.key) ? 'stringer' : s.key.includes(':riser') ? 'riser' : null;
  return parts.find((p) => p.kind === (kind ?? (parts[0]?.kind === 'body' ? 'body' : 'tread')));
}

export interface PartSolids {
  readonly part: StairPart;
  readonly index: number;
  readonly materialId: Id;
  readonly solids: readonly StairSolid[];
}

/** Tělesa vzoru po dílech typu (v pořadí dílů). */
export function stairPartSolids({ g, parts }: Pick<StairSample, 'g' | 'parts'>): PartSolids[] {
  const by = new Map<StairPart, StairSolid[]>();
  for (const s of stairSolids(g)) {
    const p = partOf(s, parts);
    if (p) by.set(p, [...(by.get(p) ?? []), s]);
  }
  return parts.map((part, index) => ({
    ...{ part, index, solids: by.get(part) ?? [] },
    materialId: part.materialId ?? g.type.materialId ?? '',
  }));
}

export const isBearing = (p: StairPart): boolean =>
  p.kind !== 'tread' && p.kind !== 'riser' && !isLandingOnly(p);

export interface StairTypeCut extends TypeCut {
  /** Díly za rovinou řezu (boční schodnice, vřetenové stupně): plochy podle pořadí dílu, od nejvzdálenější. */
  readonly behind: readonly { readonly index: number; readonly shapes: readonly PlanePolygon[] }[];
}

/** Rovina řezu: osou ramene (nebo středem vřetenového) mezi x0 a x1. */
function frameOf(spiral: { x: number; y: number } | null, x0: number, x1: number): SectionFrame {
  const y = spiral?.y ?? 0;
  return sectionFrame({ points: [vec(x0, y), vec(x1, y)], direction: 'left', depth: 5000 });
}

const moved = (list: readonly PlanePolygon[], dx: number): PlanePolygon[] =>
  list.map((s) => ({
    outer: s.outer.map((p) => vec(p.x + dx, p.y)),
    holes: s.holes.map((h) => h.map((p) => vec(p.x + dx, p.y))),
  }));

/** Pohledové plochy dílu: u schodnice jedna silueta, ostatní po tělesech. */
function behindOf(p: PartSolids, f: SectionFrame, range: SectionRange | null, x0: number) {
  const seen = convexProjection('', p.solids, f, range).sort((a, b) => b.depth - a.depth);
  if (!seen.length) return [];
  const rings = seen.flatMap((s) => s.shapes.map((x) => x.outer));
  const shapes = p.part.kind === 'stringer' ? union([], rings) : rings.flatMap((r) => planePolygon(r));
  return [{ index: p.index, shapes: moved(shapes, x0) }];
}

/** Kolik podlahy je vidět před nástupem a za ním, za výstupem, a tloušťka stropní desky (mm). */
export const STAIR_AROUND = { before: 420, after: 760, head: 360, slab: 200 } as const;

/** Stropní desky pod nástupem a za výstupem rovného ramene (okolí náhledu); jejich vršek = nosná úroveň. */
function slabs({ g, floors, concrete }: StairSample): TypeCutPart[] {
  const end = g.layout.runs[0]?.treads ?? 0;
  const x = end * g.steps.tread;
  const { before, after, head, slab } = STAIR_AROUND;
  const at = (x0: number, x1: number, top: number): TypeCutPart => ({
    ...{ layer: null, materialId: concrete, fn: 'core' },
    shapes: [{ outer: [vec(x0, top - slab), vec(x1, top - slab), vec(x1, top), vec(x0, top)], holes: [] }],
    band: {
      path: { kind: 'line', start: vec(x0, top), end: vec(x1, top) },
      sideA: 0,
      sideB: -slab,
      extend: 0,
    },
  });
  return [at(-before, after, -floors.foot), at(x, x + head, g.top - g.bottom - floors.head)];
}

/**
 * Podélný řez vzorem mezi x0 a x1 (x = 0 na první podstupnici, u vřetenového ve středu), y = výška nad podlahou.
 */
export function stairTypeCut(
  sample: StairSample,
  [x0, x1]: readonly [number, number],
  range: SectionRange | null = null,
): StairTypeCut {
  const list = stairPartSolids(sample);
  const center = sample.spiral ? (sample.g.layout.runs[0]?.arc?.center ?? null) : null;
  const f = frameOf(center, x0 + (center?.x ?? 0), x1 + (center?.x ?? 0));
  const own = list.flatMap((p) =>
    convexCut('', p.materialId, p.solids, f, range).map((c) => {
      const start = c.band.path.start;
      const end = c.band.path.end;
      const at = (q: { x: number; y: number }) => vec(q.x + x0, q.y);
      return cutPart({
        ...c,
        layer: p.index,
        fn: isBearing(p.part) ? 'core' : 'finish',
        shapes: moved(c.shapes, x0),
        band: { ...c.band, path: { ...c.band.path, start: at(start), end: at(end) } },
      });
    }),
  );
  // Za řezem je vidět jen to, co řez nezakryje: boční a krajní schodnice, u vřetenového i stupně.
  const cut = new Set(own.map((c) => c.layer));
  const behind = list
    .filter((p) => sample.spiral || (p.part.kind === 'stringer' && !cut.has(p.index)))
    .flatMap((p) => behindOf(p, f, range, x0));
  return { own, env: sample.spiral ? [] : slabs(sample), materials: sample.materials, behind };
}
