// Zkušební stavby 5-9: zrcadlo leží na obkladové desce, při změně hloubky kusu jde s ní.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetBox } from './frame.ts';

const N = 'zkušební stavby 5-9';

function panel() {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const id = f.run('cabinet.createFromTemplate', { template: 'wall-panel', ...at })[0] as string;
  const c = () => f.model.cabinets[id]!;
  const y = (role: string) => c().boards.find((b) => b.role === role)?.y;
  return { f, id, c, y };
}

it(`${N}: mělčí i hlubší kus drží zrcadlo na desce`, () => {
  const { f, id, c, y } = panel();
  for (const depth of [200, 400]) {
    f.run('cabinet.setKit', { cabinetId: id, depth });
    expect(cabinetBox(c()).dy).toBeCloseTo(depth, 6);
    expect(y('panel')).toBeCloseTo(depth - 18, 6);
    expect(y('mirror')).toBeCloseTo(depth - 22, 6);
  }
});

it(`${N}: bez poličky je hloubka jen tloušťka desky se zrcadlem, změna je nerozdělí`, () => {
  const { f, id, c, y } = panel();
  const shelf = c().boards.find((b) => b.role === 'shelfFixed')!.id;
  f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [shelf] });
  f.run('cabinet.setKit', { cabinetId: id, depth: 300, width: 600 });
  expect(cabinetBox(c()).dy).toBeCloseTo(22, 6);
  expect((y('panel') ?? 0) - (y('mirror') ?? 0)).toBeCloseTo(4, 6);
  expect(cabinetBox(c()).dx).toBeCloseTo(600, 6);
});
