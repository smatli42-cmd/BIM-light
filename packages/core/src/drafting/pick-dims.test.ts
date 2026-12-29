// Výběr navázané kóty 2D rámečkem (standard ručního kreslení 2.20) – revize 2026-12-24 RV-40.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { paperDraftsInRect } from '../sheet/paper-drafts.ts';
import { dimHeightOf, draftsAt, draftsInRect } from './pick.ts';
import { viewScale } from './text.ts';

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

it('standard-rucni-kresleni / 2.20: klik na číslo kóty 2D ji vybere (délka, poloměr, průměr i svislá)', () => {
  const f = fixture();
  const { storeyId } = f;
  const owner = { kind: 'storey' as const, storeyId };
  const view = f.model.views[f.viewId]!;
  const k = viewScale(view);
  const dim = (kind: string, ...points: ReturnType<typeof vec>[]) =>
    f.run('draft.create', { storeyId, shape: { kind: 'dim', dim: kind, points, text: null } })[0];
  const at = (x: number, y: number) => draftsAt(f.model, view, owner, vec(x, y), 1)[0]?.id;
  const flat = dim('linear', vec(0, 0), vec(4000, 0), vec(2000, 1000));
  const tall = dim('linear', vec(9000, 0), vec(9000, 4000), vec(10000, 2000));
  const round = dim('diameter', vec(20000, 0), vec(21000, 0), vec(23000, 0));
  // Střed čísla je 0,9 výšky písma nad čarou; svislá kóta má číslo vlevo.
  const up = 0.9 * dimHeightOf(f.model) * k;
  expect([at(2000, 1000 + up), at(10000 - up, 2000), at(23000, up)]).toEqual([flat, tall, round]);
  expect(at(3500, 1000 + up)).toBeUndefined();
});

it('standard-rucni-kresleni / 2.20: navázaná kóta na výkrese se vybírá tam, kde je nakreslená', () => {
  const f = fixture();
  const [sheetId = ''] = f.run('sheet.create', { name: 'List' });
  const line = (x: number) => ({ kind: 'line', a: vec(x, 100), b: vec(x + 50, 100) });
  const [id = ''] = f.run('draft.create', { sheetId, shape: line(20) });
  const [dim] = f.run('draft.dimension', {
    ...{ sheetId, dim: 'linear', at: vec(45, 120) },
    picks: [{ id, point: vec(30, 100) }],
  });
  f.run('draft.update', { draftIds: [id], shape: line(120) });
  const picked = (x0: number, x1: number) =>
    paperDraftsInRect(f.model, 'sheet', sheetId, { x0, x1, y0: 110, y1: 130 }, true).includes(dim!);
  expect([picked(10, 60), picked(130, 160)]).toEqual([false, true]);
});
