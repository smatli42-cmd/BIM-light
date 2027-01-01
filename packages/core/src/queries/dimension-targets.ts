// Dotaz pro AI: na co u stěny nebo střešního okna jde kótovat vedle líců – hotové odkazy do dimension.create.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { DimRef } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingsOf } from '../opening/geometry.ts';
import { ROOF_WINDOW_EDGES, roofWindowDimEdges } from '../roof-window/dim-edges.ts';
import { findWall, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { defineQuery } from './types.ts';

interface Target {
  readonly ref: DimRef;
  readonly label: string;
  /** Hranice vrstev: vzdálenost od referenčního líce (mm); otvor: poloha od začátku stěny (mm). */
  readonly at?: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

function wallTargets(m: Model, w: Wall): Target[] {
  const { layers, faces } = wallSection(m, w);
  const name = (i: number) => {
    const l = layers[i]?.layer;
    return `${m.materials[l?.materialId ?? '']?.name ?? '?'}${l?.function === 'core' ? ' (jádro)' : ''}`;
  };
  return [
    { ref: { wallId: w.id, face: 'ref' }, label: 'referenční líc', at: 0 },
    ...layers.slice(1).map((l, i) => ({
      ref: { wallId: w.id, face: 'layer' as const, boundary: i + 1 },
      label: `hranice ${name(i)} / ${name(i + 1)}`,
      at: r1(Math.abs(l.from - faces.ref)),
    })),
    { ref: { wallId: w.id, face: 'opp' }, label: 'protilehlý líc', at: r1(Math.abs(faces.opp - faces.ref)) },
    ...openingsOf(m, w.id).flatMap((o) =>
      (['start', 'axis', 'end'] as const).map((face, i) => ({
        ref: { wallId: w.id, openingId: o.id, face },
        label: `${['počátek', 'osa', 'konec'][i]} otvoru ${o.fill?.tag ?? ''}`.trim(),
        at: r1(o.offset + (o.width * i) / 2),
      })),
    ),
  ];
}

const windowTargets = (m: Model, id: Id): Target[] =>
  roofWindowDimEdges(m, id).map((_, edge) => ({
    ref: { outline: 'roofWindow', ownerId: id, edge },
    label: ROOF_WINDOW_EDGES[edge] ?? '',
  }));

export const dimensionTargets = defineQuery<{ elementId: Id }, Target[]>({
  name: 'dimension.targets',
  label: 'Na co jde kótovat',
  description:
    'Kótovatelná místa stěny (elementId = stěna: líce, hranice vrstev včetně líce jádra, hrany a osy oken a dveří) ' +
    'nebo střešního okna (elementId = id z roofWindow.list: hrany rámu a osy). Vrátí ref pro dimension.create a ' +
    'dimension.createSet, popis a at = u vrstev vzdálenost od referenčního líce, u otvorů od začátku stěny (mm).',
  group: 'Kóta',
  params: S.object({ elementId: S.id }, ['elementId']),
  run(m, p) {
    const w = findWall(m, p.elementId);
    if (w) return wallTargets(m, w);
    const frame = windowTargets(m, p.elementId);
    return frame.length ? frame : fail('not-found', 'Stěna ani střešní okno s tímto id v projektu není');
  },
});
