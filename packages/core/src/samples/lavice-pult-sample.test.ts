// Scéna lavice-pult (kontrola-menu 5): kusy stojí bez kolizí, doplňky jsou na bocích a desky stolů drží tvar.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { kitState } from '../cabinet/kit-state.ts';
import { topShapeOf } from '../cabinet/table-outline.ts';
import { tableTop } from '../cabinet/table.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'kontrola-menu 5 / ukázka lavice-pult';

describe(P, () => {
  const m = buildSample(findSample('lavice-pult')!, sequentialIds());
  const by = (mark: string) => Object.values(m.cabinets).find((c) => c.mark === mark)!;

  it(`${P}: žádný kus nenaráží do stěny, souseda ani do vlastních dílců`, () => {
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
  });

  it(`${P}: lavice, pult a tvary stolů`, () => {
    expect(kitState(m, by('L1'))).toMatchObject({ kind: 'bench', backrest: true, seatHeight: 450 });
    expect(kitState(m, by('L2'))).toMatchObject({ backrest: false, storage: 'drawers' });
    expect(kitState(m, by('P1'))).toMatchObject({ kind: 'counter', workHeight: 750, ledgeHeight: 1100 });
    const shape = (mark: string) => topShapeOf(by(mark).table!, tableTop(by(mark))!).shape;
    expect(['T1', 'T2', 'T3', 'T4', 'T5'].map(shape)).toEqual([
      'rounded',
      'oval',
      'contour',
      'rect',
      'round',
    ]);
    // T6: střední pár stojí pod obvodovým lubem v ose stolu, příčný lub vede mezi nimi.
    const legs = by('T6').profileParts!;
    expect(legs.filter((p) => p.gen!.startsWith('table:leg:')).map((p) => p.path[0]!.x)).toEqual([
      ...[330, 2470, 330, 2470],
      ...[1400, 1400],
    ]);
    expect(legs.filter((p) => p.gen!.startsWith('table:rail:'))).toHaveLength(5);
    expect(by('T4').table).toMatchObject({ base: 'custom', baseCount: 2 });
    expect(Object.keys(m.items)).toHaveLength(2);
    expect(by('S1').fittings!.map((f) => f.side)).toEqual(['left', 'right', 'right', 'right']);
  });
});
