// Spotřebič v přihrádce skříně (STAV-nabytek-spotrebice S2, akceptační list 1–6).
import { describe, expect, it } from 'vitest';
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawSection } from '../section/draw.ts';
import { hostSlot, nicheProblem } from './host.ts';
import { slotOf } from '../item/mount-types.ts';

const N = 'STAV-nabytek-spotrebice S2';

/** Skříňka 600 × 870 × 600 se soklem 100: nahoře přihrádka 590 (trouba), dole zásuvka. */
function ovenCabinet(f: Fixture, width = 600, x = 0, angle = 0): string {
  const [c] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x, y: 0 },
    angle,
    width,
    height: 870,
    depth: 600,
    plinth: 100,
  });
  f.run('cabinet.splitSpace', { cabinetId: c, path: [], dir: 'rows' });
  f.run('cabinet.setSpaceSize', { cabinetId: c, path: [0], size: 590 });
  f.run('cabinet.setSpace', { cabinetId: c, path: [1], front: 'drawers', drawers: 1 });
  return c!;
}

/** Skříňka pro myčku 636 × 870 × 600 bez soklu (nika 600 × 834). */
function dishwasherCabinet(f: Fixture, x = 1000): string {
  const [c] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x, y: 0 },
    width: 636,
    height: 870,
    depth: 600,
    plinth: 0,
  });
  return c!;
}

describe(`${N}: spotřebič v přihrádce`, () => {
  it(`${N} 1: trouba v přihrádce – střed šířky, spodek na desce, líc těla v líci korpusu, bez polic a čela`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    f.run('cabinet.setSpace', { cabinetId: c, path: [0], shelves: 2, front: 'door' });
    const [id] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [0] } });
    const it = f.model.items[id!]!;
    const cab = f.model.cabinets[c]!;
    const slot = hostSlot(f.model, slotOf(it)!)!;
    expect(it.mount).toEqual({ kind: 'slot', cabinetId: c, path: [0], space: 'p1' });
    expect(it.storeyId).toBe(cab.storeyId);
    const local = toLocal(cabinetFrame(f.model, cab), it.point);
    expect(local.x).toBeCloseTo(300, 3);
    // Tělo trouby 525 (570 − čelo 20 − madlo 25) od líce korpusu (y0 = tloušťka čela zásuvky 18).
    expect(local.y).toBeCloseTo(slot.y0 + 525, 3);
    expect(it.elevation).toBeCloseTo(slot.rect.z0, 3);
    expect(it.rotation).toBe(0);
    const sp = cab.spaces?.kind === 'split' ? cab.spaces.children[0] : null;
    expect(sp).toMatchObject({ kind: 'panel', shelves: 0, front: 'none' });
    expect(cab.boards.filter((b) => /^(shelf|front):0:/.test(b.gen ?? ''))).toEqual([]);
  });

  it(`${N} 2: myčka dostane čelo integrované – dvířka bez pantů, značka sklopení vrcholem nahoru`, () => {
    const f = fixture();
    const c = dishwasherCabinet(f, 0);
    f.run('item.place', { template: 'dishwasher', mount: { kind: 'slot', cabinetId: c, path: [] } });
    const cab = f.model.cabinets[c]!;
    expect(cab.spaces).toMatchObject({ kind: 'panel', front: 'integrated', shelves: 0 });
    const front = cab.boards.find((b) => b.gen === 'front:r:0')!;
    expect(front).toMatchObject({ role: 'door', name: 'čelo spotřebiče' });
    expect(front.hinge).toBeUndefined();
    const [s] = f.run('section.create', {
      start: { x: -200, y: -800 },
      end: { x: 900, y: -800 },
      direction: 'left',
    });
    const marks = drawSection(f.model, s!).primitives.filter(
      (p) => p.kind === 'line' && p.source.role === `otevírání ${front.id}`,
    );
    expect(marks).toHaveLength(1);
    const pts = marks[0]!.kind === 'line' ? marks[0]!.points : [];
    // Vrchol (prostřední bod) výš než oba konce.
    expect(pts[1]!.y).toBeGreaterThan(Math.max(pts[0]!.y, pts[2]!.y));
  });

  it(`${N} 2: lednice (vysoký integrovaný spotřebič) má integrované čelo na pantech vlevo`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 600, height: 1900, depth: 600, plinth: 100 },
    });
    f.run('item.place', { template: 'fridge', mount: { kind: 'slot', cabinetId: c, path: [] } });
    const cab = f.model.cabinets[c!]!;
    expect(cab.spaces).toMatchObject({ front: 'integrated', hinge: 'left' });
    expect(cab.boards.find((b) => b.gen === 'front:r:0')!.hinge).toBe('left');
  });

  it(`${N} 3: kontrola niky – přihrádka 582 hlásí česky, 564 bez hlášky`, () => {
    const f = fixture();
    const wide = ovenCabinet(f, 618);
    const ok = ovenCabinet(f, 600, 1000);
    const [a] = f.run('item.place', {
      template: 'oven',
      mount: { kind: 'slot', cabinetId: wide, path: [0] },
    });
    const [b] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: ok, path: [0] } });
    expect(nicheProblem(f.model, f.model.items[a!]!)).toBe(
      'Přihrádka 1: trouba vestavná potřebuje niku š 560–568 mm, má 582 mm',
    );
    expect(nicheProblem(f.model, f.model.items[b!]!)).toBeNull();
    const r = f.editor.query('appliance.list', { cabinetId: wide });
    expect(r.ok && r.data).toEqual([
      expect.objectContaining({
        nicheMessage: expect.stringContaining('má 582 mm'),
        cabinet: 'A01, přihrádka 1',
      }),
    ]);
  });

  it(`${N} 4: posun a změna skříně posunou spotřebič s přihrádkou`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    const [id] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [0] } });
    const before = f.model.items[id!]!;
    f.run('selection.move', { cabinetIds: [c], vector: { x: 500, y: 200, z: 0 } });
    const moved = f.model.items[id!]!;
    expect(moved.point.x - before.point.x).toBeCloseTo(500, 3);
    expect(moved.point.y - before.point.y).toBeCloseTo(200, 3);
    f.run('cabinet.setCorpus', { cabinetId: c, height: 900 });
    expect(f.model.items[id!]!.elevation - moved.elevation).toBeCloseTo(30, 3);
  });

  it(`${N} 5: smazaná skříň – spotřebič zůstane volně na místě s upozorněním; zaniklá přihrádka totéž`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    const [id] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [0] } });
    const at = f.model.items[id!]!.point;
    const r = f.editor.execute('selection.delete', { cabinetIds: [c] });
    expect(r.ok && r.notes).toEqual(['Spotřebič T1 zůstal volně na místě – skříň A01 byla smazána.']);
    expect(f.model.items[id!]!.mount).toBeUndefined();
    expect(f.model.items[id!]!.point).toEqual(at);

    const c2 = ovenCabinet(f, 600, 2000);
    const [id2] = f.run('item.place', {
      template: 'oven',
      mount: { kind: 'slot', cabinetId: c2, path: [1] },
    });
    const m = f.editor.execute('cabinet.mergeSpace', { cabinetId: c2, path: [] });
    expect(m.ok && m.notes?.[0]).toContain('přihrádka 2 skříně');
    expect(f.model.items[id2!]!.mount).toBeUndefined();
  });

  it(`${N} 6: pohled – za integrovaným čelem je myčka čárkovaně jako zakryté dílce`, () => {
    const f = fixture();
    const c = dishwasherCabinet(f, 0);
    const [id] = f.run('item.place', {
      template: 'dishwasher',
      mount: { kind: 'slot', cabinetId: c, path: [] },
    });
    const [s] = f.run('section.create', {
      start: { x: -200, y: -800 },
      end: { x: 900, y: -800 },
      direction: 'left',
    });
    const hidden = drawSection(f.model, s!).primitives.filter(
      (p) => p.source.elementId === id && p.source.role === 'skrytý spotřebič',
    );
    expect(hidden.length).toBeGreaterThan(0);
  });

  it(`${N}: kopie skříně se spotřebičem – kopie spotřebiče jde do kopie přihrádky`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    const [id] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [0] } });
    const made = f.run('selection.copy', {
      cabinetIds: [c],
      itemIds: [id],
      vectors: [{ x: 1000, y: 0, z: 0 }],
    });
    const copy = Object.values(f.model.items).find((it) => it.id !== id)!;
    expect(made).toContain(copy.id);
    expect(slotOf(copy)?.cabinetId).not.toBe(c);
    expect(f.model.cabinets[slotOf(copy)!.cabinetId]).toBeDefined();
  });
  it(`${N} (kontrola kroku): obsazená přihrádka – druhý spotřebič příkaz odmítne, stejný kus znovu projde`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    const [id] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [0] } });
    const r = f.editor.execute('item.place', {
      template: 'microwave',
      mount: { kind: 'slot', cabinetId: c, path: [0] },
    });
    expect(!r.ok && r.error.message).toBe('mount: v přihrádce 1 skříně A01 už je spotřebič T1');
    const [mv] = f.run('item.place', {
      template: 'microwave',
      storeyId: f.storeyId,
      point: { x: 2000, y: 0 },
    });
    const u = f.editor.execute('item.update', {
      itemId: mv,
      mount: { kind: 'slot', cabinetId: c, path: [0] },
    });
    expect(u.ok).toBe(false);
    f.run('item.update', { itemId: id, mount: { kind: 'slot', cabinetId: c, path: [0] } });
  });

  it(`${N} (SP-1): nové rozdělení ze šablony – spotřebič se nepřesune potichu do cizí přihrádky`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    const [id] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [0] } });
    const r = f.editor.execute('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-base' });
    expect(r.ok && r.notes?.[0]).toContain('Spotřebič T1 zůstal volně na místě');
    expect(f.model.items[id!]!.mount).toBeUndefined();
  });

  it(`${N} (SP-1): sloučení přihrádek – spotřebič v přihrádce, která zůstala, jde s ní`, () => {
    const f = fixture();
    const c = ovenCabinet(f);
    f.run('cabinet.splitSpace', { cabinetId: c, path: [1], dir: 'cols' });
    const [id] = f.run('item.place', {
      template: 'warmingDrawer',
      mount: { kind: 'slot', cabinetId: c, path: [1, 0] },
    });
    const r = f.editor.execute('cabinet.mergeSpace', { cabinetId: c, path: [1, 0] });
    expect(r.ok && r.notes).toBeUndefined();
    expect(slotOf(f.model.items[id!]!)?.path).toEqual([1]);
  });
});
