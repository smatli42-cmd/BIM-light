// Typ patky na vzoru pro Editor typů (docs/maketa-zaklady.md, E4): jedna patka pod středem sloupku. Řez, půdorys
// i tělesa počítá stejná funkce jako výkres, výkaz a 3D (footing/foundation.ts, základ 4). Střed sloupku = počátek,
// z = 0 horní líc patky.
import type { PlanePolygon } from '../covering/polygon.ts';
import { foundation, type FootingSolved } from '../footing/foundation.ts';
import type { FootingType } from '../footing/types.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { footingPartCut } from './footing.ts';
import { only } from './models.ts';
import type { TypeCut } from './types.ts';

const ID_PREFIX = 0xad;

let built: Model | null = null;
const scene = (): Model =>
  (built ??= buildSample(
    {
      key: 'type-footing-pad',
      title: '',
      description: '',
      kind: 'scena',
      date: '',
      build: (c) => void c.run('footing.create', { storeyId: c.storeyId, at: vec(0, 0) }),
    },
    sequentialIds(ID_PREFIX),
  ));

export interface PadSample {
  readonly type: FootingType;
  /** Výška patky (mm). */
  readonly height: number;
  readonly strips: readonly FootingSolved[];
  readonly materials: Model['materials'];
  readonly around: Readonly<Record<'soil' | 'steel' | 'wood', Id>>;
}

const AROUND = { soil: 'Zemina', steel: 'Ocel', wood: 'Dřevo' } as const;

/** Vzorová patka typu `t` s horním lícem v úrovni 0. */
export function padSample(project: Model, t: FootingType): PadSample {
  const base = scene();
  const { manual: _m, bottom: _b, ...own } = only(Object.values(base.footings), 'patka');
  const footing = { ...own, typeId: t.id, top: { at: 'level' as const, offset: 0 } };
  const materials = { ...base.materials, ...project.materials };
  const model: Model = {
    ...base,
    materials,
    footings: { [footing.id]: footing },
    footingTypes: { [t.id]: t },
  };
  const byName = (name: string): Id =>
    Object.values(base.materials).find((x) => x.name.startsWith(name))?.id ?? '';
  const strips = foundation(model);
  return {
    type: t,
    height: strips[0] ? strips[0].range.top - strips[0].range.bottom : 0,
    strips,
    materials,
    around: { soil: byName(AROUND.soil), steel: byName(AROUND.steel), wood: byName(AROUND.wood) },
  };
}

/** Patka je v řezu vidět celou šířkou (rovina středem sloupku). */
const widthSpan = (shape: readonly PlanePolygon[]): readonly [number, number] | null => {
  const xs = shape.flatMap((p) => p.outer.map((q) => q.x));
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
};

/** Řez patkou středem sloupku po částech. */
export const padTypeCut = (s: PadSample): TypeCut => ({
  own: s.type.parts.flatMap((_, i) => footingPartCut(only(s.strips, 'patka'), i, widthSpan)),
  env: [],
  materials: s.materials,
});
