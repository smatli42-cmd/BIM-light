// Výměry podhledu v podkroví (P10): šikminy, vodorovná část, kolínka a délky zlomů. Čte je panel, dotaz i výpis.
import { polygonsArea } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { slopeAngle, slopeArea } from './attic.ts';
import { kneeArea } from './attic-bodies.ts';
import { atticShape, jointLength, type JointKind } from './attic-parts.ts';
import type { CeilingSolved } from './solve.ts';

/** Výměry podhledu v podkroví (mm², mm) a sklony šikmin od největší plochy. */
export interface AtticSizes {
  readonly slope: number;
  readonly flat: number;
  /** Kolínka s deskami podhledu a zvlášť ta, která nese předstěna. */
  readonly knee: number;
  readonly front: number;
  readonly joints: Readonly<Record<JointKind, number>>;
  readonly angles: readonly number[];
  /** Nejnižší a nejvyšší horní hrana kolínka nad podlahou (mm); null = kolínko není. */
  readonly kneeHeight: readonly [number, number] | null;
}

export function atticSizes(m: Model, s: CeilingSolved): AtticSizes {
  const { knees, joints } = atticShape(m, s);
  const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
  const of = (kind: JointKind) => sum(joints.filter((j) => j.kind === kind).map(jointLength));
  const heights = knees.map((k) => k.top - s.floor);
  const byAngle = new Map<number, number>();
  for (const p of s.slopes) {
    const deg = Math.round(slopeAngle(p.plane) * 10) / 10;
    byAngle.set(deg, (byAngle.get(deg) ?? 0) + polygonsArea(p.polygons));
  }
  return {
    slope: sum(s.slopes.map(slopeArea)),
    flat: sum(s.regions.map((r) => polygonsArea(r.polygons))),
    knee: sum(knees.filter((k) => !k.front).map((k) => kneeArea(m, k, s.floor))),
    front: sum(knees.filter((k) => k.front).map((k) => kneeArea(m, k, s.floor))),
    joints: { flat: of('flat'), knee: of('knee'), ridge: of('ridge') },
    angles: [...byAngle].sort((a, b) => b[1] - a[1]).map(([deg]) => deg),
    kneeHeight: heights.length ? [Math.min(...heights), Math.max(...heights)] : null,
  };
}
