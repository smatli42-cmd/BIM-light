// Výběr navázané kóty 2D rámečkem (standard ručního kreslení 2.20) – revize 2026-12-24 RV-40.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { draftsInRect } from './pick.ts';

it('standard-rucni-kresleni / 2.20: rámeček vybere navázanou kótu tam, kde je nakreslená', () => {
  const f = fixture();
  const owner = { kind: 'storey' as const, storeyId: f.storeyId };
  const line = (y: number) => ({ kind: 'line', a: vec(0, y), b: vec(1000, y) });
  const [id = ''] = f.run('draft.create', { storeyId: f.storeyId, shape: line(0) });
  const [dim] = f.run('draft.dimension', {
    storeyId: f.storeyId,
    dim: 'linear',
    picks: [{ id, point: vec(300, 0) }],
    at: vec(500, 5200),
  });
  const view = f.model.views[f.viewId]!;
  const picked = (y0: number, y1: number) =>
    draftsInRect(f.model, view, owner, { x0: -500, x1: 1500, y0, y1 }, false);
  expect(picked(-100, 6000)).toContain(dim);
  // Kótovaná čára se posune ke kótě: kóta je teď celá mezi y = 4900 a 5400.
  f.run('draft.update', { draftIds: [id], shape: line(5000) });
  expect(picked(4900, 6000)).toContain(dim);
});
