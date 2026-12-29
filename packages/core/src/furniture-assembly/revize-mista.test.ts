// Místa sestav, která do revize 2026-12-29 nehlídal žádný test (schválně vložená chyba prošla).
import { expect, it } from 'vitest';
import { room, start } from '../ai/scenario-helpers.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { assemblySpans, dragSharedEnd } from './shared-ends.ts';
import type { WallBehind } from './wall-behind.ts';

const R = 'revize 2026-12-29 / sestavy';

/** Řada skříněk daných šířek se soklem, sestava daleko od stěn. */
function row(widths: readonly number[], more: Record<string, unknown> = {}) {
  const f = fixture();
  let x = 0;
  const ids = widths.map((width) => {
    const size = { width, height: 820, depth: 560, plinth: 100, doors: 1 };
    const at = { storeyId: f.storeyId, point: vec(x, 20000) };
    x += width;
    return f.run('cabinet.create', { ...at, ...size, ...more })[0] ?? '';
  });
  const [aid = ''] = f.run('assembly.create', { memberIds: ids });
  const a = () => {
    const found = f.model.furnitureAssemblies[aid];
    if (!found) throw new Error('sestava chybí');
    return found;
  };
  return { f, ids, aid, a };
}

it(`${R}: stěna za sestavou je na jejím podlaží, i když patro nad ní má stejné místnosti`, () => {
  const c = start();
  const up = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 })[0] ?? '';
  // Patro se kreslí první, jeho místnost je tedy v projektu dřív.
  const upper = room({ ...c, storeyId: up });
  c.ai.call('room.create', { storeyId: up, point: vec(5500, 300) });
  const lower = room(c);
  c.ai.call('room.create', { storeyId: c.storeyId, point: vec(5500, 300) });
  const at = { storeyId: c.storeyId, point: vec(1500, 3300) };
  const [id = ''] = c.ai.call<string[]>('assembly.createRow', { kind: 'kitchen', width: 2400, ...at });
  const [found] = c.ai.call<{ wallBehind: WallBehind | null }[]>('assembly.list', { assemblyId: id });
  const wall = found?.wallBehind;
  expect(upper).not.toContain(wall?.wallId);
  expect(lower).toContain(wall?.wallId);
});

it(`${R}: konec dílu se přichytí k nejbližší hraně, ne k poslední v dosahu`, () => {
  const { f, ids, aid, a } = row([600, 100, 600]);
  const [plinth = ''] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  const { members } = assemblySpans(f.model, a());
  const [x0, x1] = [members[0]?.x1 ?? 0, members[1]?.x1 ?? 0];
  expect(x1 - x0).toBe(100);
  const to = (x: number) => dragSharedEnd(f.model, plinth, 'end', x, { tol: 95 })?.params;
  expect(to(x0 + 20)).toMatchObject({ to: ids[0], endOffset: 0 });
  expect(to(x1 - 20)).toMatchObject({ to: ids[1], endOffset: 0 });
});

it(`${R}: volná kóta sestavy zůstane na místě, když si první kus vymění pořadí se sousedem`, () => {
  const { f, ids, aid, a } = row([600, 900]);
  // Body mimo hrany kusů, kóta se tedy drží jen soustavy sestavy.
  const points = [vec(130, -700), vec(410, -700)];
  f.run('assembly.addDim', { assemblyId: aid, view: 'plan', points, offset: -200 });
  const first = () => f.model.cabinets[a().memberIds[0] ?? '']?.position.x ?? NaN;
  const world = () => a().dims?.[0]?.points.map((p) => Math.round(first() + p.x));
  expect(a().dims?.[0]?.refs).toBeUndefined();
  const was = world();
  f.run('assembly.moveMember', { assemblyId: aid, memberId: ids[1], side: 'left' });
  expect(world()).toEqual(was);
});

it(`${R}: boční sokl na nožkách je za bokem stejně hluboko jako přední za čelem`, () => {
  const { f, ids, aid } = row([600, 600], { plinthStyle: 'legs' });
  const [plinth = ''] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth', returns: 'both' });
  const [sokl, first] = [f.model.cabinets[plinth], f.model.cabinets[ids[0] ?? '']];
  const front = (sokl?.position.y ?? 0) - (first?.position.y ?? 0);
  const left = (sokl?.position.x ?? 0) - (first?.position.x ?? 0);
  expect([front, left]).toEqual([50, 50]);
  // Dvě skříňky 1200 mm, sokl o 50 mm kratší na každé straně.
  expect(sokl?.boards.find((b) => b.orientation === 'front')?.length).toBe(1100);
});
