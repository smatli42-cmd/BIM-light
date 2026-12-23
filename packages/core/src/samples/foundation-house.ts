// Vymyšlený dům pro základy (maketa základů, dum.mjs): přízemí domu s podkrovím bez desky a bez základů – obvod 465,
// střední nosná zeď 330, šest příček 135, dveře, okno a stůl. Míry jsou v loft-house-plan.ts.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { H, W, X, Y } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

export interface FoundationHouse {
  /** Obvod: západní, severní, východní, jižní. */
  readonly outer: readonly Id[];
  /** Střední nosná zeď. */
  readonly middle: Id;
  readonly partitions: readonly Id[];
}

function partitionType(c: SampleContext): Id {
  const material = (name: string) => Object.values(c.model.materials).find((m) => m.name === name)?.id;
  const plaster = { materialId: material('Omítka'), thickness: 10, function: 'finish' };
  const core = { materialId: material('Zdivo keramické'), thickness: 115, function: 'core' };
  const [id = ''] = c.run('wallType.create', {
    name: 'Příčka 135',
    layers: [plaster, core, plaster],
    properties: { function: 'partition', loadBearing: false, isExternal: false },
  });
  return id;
}

export function foundationHouse(c: SampleContext): FoundationHouse {
  const g = c.storeyId;
  const outer = c.run('wall.rectangle', {
    ...{ storeyId: g, typeId: c.type('Obvodová zateplená 465') },
    ...{ a: vec(0, 0), b: vec(W, H) },
  });
  const line = (typeId: Id, x0: number, y0: number, x1: number, y1: number): Id =>
    c.run('wall.create', {
      storeyId: g,
      typeId,
      path: { kind: 'line', start: vec(x0, y0), end: vec(x1, y1) },
      side: y1 > y0 ? 'right' : 'left',
      autoConnect: true,
    })[0] ?? '';
  const middle = line(c.type('Nosná zeď 330'), 0, Y.bearing[0], W, Y.bearing[0]);
  const p = partitionType(c);
  const partitions = [
    line(p, X.kitchen[0], Y.bearing[1], X.kitchen[0], H),
    line(p, X.living[0], 0, X.living[0], Y.bearing[0]),
    line(p, X.utility[0], Y.study[0], W, Y.study[0]),
    line(p, X.utility[0], Y.study[0], X.utility[0], Y.bearing[0]),
    line(p, X.hall[0], Y.bearing[1], X.hall[0], H),
    line(p, X.hall[1], Y.entry[0], W, Y.entry[0]),
  ];
  return { outer, middle, partitions };
}
