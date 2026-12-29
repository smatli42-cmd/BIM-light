// Řada kót zůstane po změně stěn v jedné čáře (zkušební stavby 2026-12-29, nález 1-9).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { dimensionLine } from './align.ts';

/** Dům 10 × 6 m, dvě příčky 125 blízko sebe a okno; kóta celé spodní stěny se všemi stěnami. */
function house(scale: number) {
  const f = fixture();
  const [, , wallId] = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(10000, 6000),
  });
  for (const x of [5000, 5600])
    f.line(vec(x, 0), vec(x, 6000), { typeId: f.type('Příčka 125'), autoConnect: true });
  f.run('opening.create', { wallId, offset: 2000, width: 1500, height: 1500, sill: 900 });
  f.run('view.setScale', { viewId: f.viewId, scale });
  const ids = f.run('dimension.wholeWall', { wallId, viewId: f.viewId, walls: true });
  return { f, ids };
}

describe('zkušební stavby 1-9: řada kót po změně stěn', () => {
  const lineY = (h: ReturnType<typeof house>, id: string) =>
    Math.round(dimensionLine(h.f.model, h.f.model.dimensions[id]!)!.start.y);
  const walls = (h: ReturnType<typeof house>) => Object.values(h.f.model.elements).map((e) => e.id);

  it('změna typu všech stěn na silnější: řetěz zůstane v jedné čáře před lícem a Zpět ho vrátí', () => {
    const h = house(100);
    const chain = h.ids.slice(0, -1);
    const before = chain.map((id) => lineY(h, id));
    h.f.run('wall.setType', { wallIds: walls(h), typeId: h.f.type('Obvodová zateplená 465') });
    expect(new Set(chain.map((id) => lineY(h, id))).size).toBe(1);
    h.f.editor.undo();
    expect(chain.map((id) => lineY(h, id))).toEqual(before);
  });

  it('posun okótované stěny: celá řada jde s ní', () => {
    const h = house(100);
    const chain = h.ids.slice(0, -1);
    const y = lineY(h, chain[0]!);
    const opening = Object.values(h.f.model.openings)[0]!;
    h.f.run('wall.offset', { wallId: opening.hostId, distance: 400 });
    const now = chain.map((id) => lineY(h, id));
    expect(new Set(now).size).toBe(1);
    expect(Math.abs(now[0]! - y)).toBe(400);
  });
});
