// Kóta délky líce po rozdělení stěny (kontrola kola 8, R1204-3): měřila by jen první část. Změní se proto na kótu
// mezi vzdálenými čely obou částí se stejnou hodnotou a čarou; kde to nejde (šikmý roh, tětiva), dostane každá
// část svou kótu. Poloměr a průměr platí pro obě části stejně.
import { withLineThrough } from '../dimension/align.ts';
import { facePath, measureDimension } from '../dimension/measure.ts';
import {
  isOutlineRef,
  isRadial,
  type Dimension,
  type LengthDimension,
  type LinearDimension,
} from '../dimension/types.ts';
import { offsetPath } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SplitParts } from './split-refs.ts';

/** Kóta mezi čelem první a druhé části ve stejné čáře, nebo null (měřila by jinou délku). */
function betweenCaps(before: Model, m: Model, d: LengthDimension, s: SplitParts): LinearDimension | null {
  if (isOutlineRef(d.ref) || (d.measure ?? 'arc') !== 'arc') return null;
  const { kind: _k, ref, measure: _m, ...base } = d;
  const arc = s.w.path.kind === 'arc' && Math.abs(s.w.path.bulge) > 1e-9;
  if (ref.face !== 'ref' && ref.face !== 'opp' && (arc || ref.face !== 'axis')) return null;
  const face = ref.face === 'opp' ? 'opp' : 'ref';
  const next: LinearDimension = {
    ...base,
    kind: 'linear',
    refs: [
      { wallId: s.a.id, face: 'start' },
      { wallId: s.b.id, face: 'end' },
    ],
    ownerRef: 1,
    offset: 0,
    ...(arc && { arc: { wallId: s.a.id, face } }),
  };
  const same = Math.abs(measureDimension(m, next) - measureDimension(before, d)) < 0.5;
  return same
    ? (withLineThrough(m, next, offsetPath(facePath(before, ref), d.offset).start) as LinearDimension)
    : null;
}

/** Kóty místo délkové kóty rozdělené stěny. Zamčená, kterou nejde převést, zůstane – rozdělení odmítne zámek. */
export function splitLength(before: Model, m: Model, d: LengthDimension, s: SplitParts): Dimension[] {
  if (isRadial(d.measure) || isOutlineRef(d.ref)) return [d];
  const whole = betweenCaps(before, m, d, s);
  if (whole) return [whole];
  if (d.locked) return [d];
  const part = { ...d, textOverride: null };
  return [part, { ...part, id: s.newId(), ref: { ...d.ref, wallId: s.b.id } }];
}
