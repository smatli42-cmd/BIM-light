// Řádky výpisu za podhled v podkroví (P10): šikminy a kolínka v m² ve skutečné velikosti, zlomy v metrech podle provedení.
// Desky předstěny patří do výpisu stěn.
import { polygonsArea, planePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { slopeAngle, slopeArea, windowsOf } from './attic.ts';
import { boxArea, kneeArea, kneeHoles } from './attic-bodies.ts';
import { atticShape, jointLength, type JointKind } from './attic-parts.ts';
import type { CeilingQuantity } from './quantities.ts';
import type { CeilingSolved } from './solve.ts';
import type { CeilingAttic, CeilingJoint } from './types.ts';

export const JOINT_NAMES: Readonly<Record<CeilingJoint, string>> = {
  ...{ flex: 'pružný roh', round: 'oblý', shadow: 'stínová spára' },
};
const PLACES: Readonly<Record<JointKind, string>> = {
  ...{ flat: 'šikmina a strop', knee: 'šikmina a kolínko', ridge: 'dvě šikminy' },
};
const ORDER: readonly JointKind[] = ['flat', 'ridge', 'knee'];
const jointOf = (a: CeilingAttic | undefined, kind: JointKind): CeilingJoint =>
  (kind === 'knee' ? a?.kneeJoint : a?.flatJoint) ?? 'flex';

/** Otvory v šikminách a kolínkách (mm²): střešní okna a okna nízkých stěn. */
export function atticHoles(m: Model, s: CeilingSolved, hits: (h: readonly Vec2[]) => boolean): number[] {
  const roofs = [...new Set(s.slopes.map((p) => p.roofId))];
  const windows = roofs.flatMap((id) => windowsOf(m, id)).filter(hits);
  const knees = atticShape(m, s).knees.filter((k) => !k.front);
  return [
    ...windows.map((h) => polygonsArea(planePolygon(h))),
    ...knees.flatMap((k) => kneeHoles(m, k).map(boxArea)),
  ];
}

type Add = (key: string, q: CeilingQuantity) => void;

/** Přičte řádky podhledu `s`; otvory do `limit` (m²) se neodečítají. */
export function addAttic(m: Model, s: CeilingSolved, limit: number, add: Add): void {
  const { knees, joints } = atticShape(m, s);
  for (const p of s.slopes) {
    const deg = String(Math.round(slopeAngle(p.plane) * 10) / 10).replace('.', ',');
    const text = `${p.type.name}, šikmina ${deg}°`;
    add(`${p.type.id}|${text}`, { kind: 'slope', mark: p.type.mark, text, area: slopeArea(p) });
  }
  for (const k of knees.filter((x) => !x.front)) {
    const area = kneeArea(m, k, s.floor, (b) => boxArea(b) > limit * 1e6 + 1);
    const text = `${k.type.name}, kolínko`;
    add(`${k.type.id}|${text}`, { kind: 'slope', mark: k.type.mark, text, area });
  }
  for (const j of [...joints].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))) {
    const text = `Zlom ${PLACES[j.kind]}, ${JOINT_NAMES[jointOf(s.ceiling.attic, j.kind)]}`;
    add(text, { kind: 'joint', mark: 'ZL', text, length: jointLength(j) });
  }
}
