// Podkroví (P10) pryč: smazání podhledu a přepnutí na rovný (kontrola a pokyn 30. 12. 2026, základ 16).
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { atticRoom } from './testing-attic.ts';

const P = 'navrh-podhledy P10 / základ 16';

function made(path: string, knee?: number, slope?: number) {
  const t = atticRoom(slope, knee);
  const [id = '', ...fronts] = t.f.run('ceiling.create', { roomId: t.roomId, attic: path });
  const run = (name: string, p: object) => {
    const r = t.f.editor.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return (r.notes ?? []).join(' ');
  };
  const left = () => fronts.filter((w) => t.f.model.elements[w]);
  return { ...t, id, fronts, run, left };
}
const byPath = (first: string) => (t: ReturnType<typeof made>) =>
  first === 'Delete'
    ? t.run('selection.delete', { ceilingIds: [t.id] })
    : t.run('ceiling.delete', { ceilingIds: [t.id] });

describe.each(['Delete', 'tlačítko'])(`${P}: smazání podhledu (%s)`, (way) => {
  const remove = byPath(way);

  it(`${P}: smaže i předstěny, které založil, a Zpět vrátí všechno jedním krokem`, () => {
    const t = made('front');
    expect(t.left()).toHaveLength(2);
    expect(remove(t)).toBe('');
    expect(t.left()).toEqual([]);
    t.f.editor.undo();
    expect(t.left()).toHaveLength(2);
    expect(t.f.model.ceilings[t.id]).toBeDefined();
  });

  it(`${P}: předstěna upravená ručně zůstane a hláška to řekne, podhled už ji nemění`, () => {
    const t = made('front');
    const [mine = ''] = t.fronts;
    expect(t.run('wallFront.update', { wallId: mine, depth: 300 })).toContain('Předstěna je teď vaše');
    t.run('ceiling.setAttic', { ceilingId: t.id, depth: 500 });
    remove(t);
    expect(t.left()).toEqual([mine]);
  });

  it(`${P}: předstěnu s oknem nebo kótou nesmaže potichu`, () => {
    const t = made('front');
    const [first = '', second = ''] = t.fronts;
    t.f.run('opening.create', { wallId: first, offset: 1000, width: 600, height: 600, sill: 200 });
    t.f.run('dimension.wholeWall', { wallId: second, side: 'ref', viewId: t.f.viewId });
    const note = remove(t);
    expect(t.left()).toEqual([first, second]);
    expect(note).toContain('Předstěna zůstala stát, je v ní okno');
    expect(note).toContain('vede k ní kóta');
    expect(t.f.wall(first).front?.attic).toBeUndefined();
  });

  it(`${P}: předmět z předstěny přejde na stěnu za ní a hláška to řekne`, () => {
    const t = made('front');
    const [wall = ''] = t.fronts;
    const before = Object.keys(t.f.model.items).length;
    t.f.run('item.place', { template: 'washbasin', along: { wall, from: 'left', axis: 3000 } });
    const note = remove(t);
    expect(Object.keys(t.f.model.items)).toHaveLength(before + 1);
    expect(t.left()).toEqual([]);
    expect(note).toContain('přešly na stěnu za ní');
  });
});

describe(`${P}: podhled založený pod krokvemi po přepnutí na rovný`, () => {
  const flat = (t: ReturnType<typeof made>) => {
    const s = t.solved(t.id);
    const area = s.regions.reduce((sum, r) => sum + polygonsArea(r.polygons), 0);
    return { height: s.bottom - s.floor, share: area / polygonsArea(s.plan) };
  };

  it(`${P}: nad nízkou stěnou se celý nevejde, dostane 2 500 a hláška řekne proč`, () => {
    const t = made('rafters');
    const note = t.run('ceiling.setAttic', { ceilingId: t.id, path: 'off' });
    expect(flat(t).height).toBe(2500);
    expect(note).toContain('nekryje celou místnost');
    expect(note).toContain('2 000 mm');
  });

  it(`${P}: pod vyšší stěnou leží celý pod nejnižším místem střechy`, () => {
    const t = made('rafters', 2300, 20);
    expect(t.run('ceiling.setAttic', { ceilingId: t.id, path: 'off' })).toBe('');
    expect(flat(t).height).toBeGreaterThanOrEqual(2200);
    expect(flat(t).height).toBeLessThanOrEqual(2350);
    expect(flat(t).share).toBeCloseTo(1, 3);
  });

  it(`${P}: poslední rovná výška se vrátí`, () => {
    const t = made('rafters');
    t.run('ceiling.setAttic', { ceilingId: t.id, path: 'collar', clearHeight: 2350 });
    t.run('ceiling.setAttic', { ceilingId: t.id, path: 'rafters' });
    t.run('ceiling.setAttic', { ceilingId: t.id, path: 'off' });
    expect(flat(t).height).toBe(2350);
  });
});
