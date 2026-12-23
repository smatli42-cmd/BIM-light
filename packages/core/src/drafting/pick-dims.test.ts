// Výběr navázané kóty 2D rámečkem (standard ručního kreslení 2.20) – revize 2026-12-24 RV-40.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { draftsInRect } from './pick.ts';

it('standard-rucni-kresleni / 2.20: rámeček vybere navázanou kótu tam, kde je nakreslená', () => {
  const f = fixture();
  const owner = { kind: 'storey' as const, storeyId: f.storeyId };
  const line = (x: number) => ({ kind: 'line', a: vec(x, 0), b: vec(x + 1000, 0) });
  const [id = ''] = f.run('draft.create', { storeyId: f.storeyId, shape: line(0) });
  const picks = [{ id, point: vec(300, 0) }];
  const [dim] = f.run('draft.dimension', { storeyId: f.storeyId, dim: 'linear', picks, at: vec(500, 600) });
  const view = f.model.views[f.viewId]!;
  const picked = (x0: number, x1: number) =>
    draftsInRect(f.model, view, owner, { x0, x1, y0: 400, y1: 800 }, true).includes(dim!);
  expect([picked(-200, 1200), picked(2900, 4200)]).toEqual([true, false]);
  // Kótovaná čára se posune o 3 m doprava a kóta s ní.
  f.run('draft.update', { draftIds: [id], shape: line(3000) });
  expect([picked(-200, 400), picked(3600, 4200)]).toEqual([false, true]);
});
