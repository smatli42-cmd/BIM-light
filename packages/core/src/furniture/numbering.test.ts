// Čísla nábytku za sebou podle polohy (zadání uživatele 2026-12-22, STAV-interier „Čísla za sebou“ 1–7).
import { describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allFurnitureFacts, furnitureMarks } from './index.ts';
import { liveDraft } from './label.ts';

const P = 'STAV-interier Čísla za sebou';

/** Obdélníková místnost 6 × 4 m s levým dolním rohem v x0 (osy stěn), číslo `number`. */
function room(f: Fixture, x0: number, number: string, storeyId = f.storeyId): Id {
  const points = [vec(x0, 0), vec(x0 + 6000, 0), vec(x0 + 6000, 4000), vec(x0, 4000)];
  f.run('wall.chain', { storeyId, typeId: f.type('Zdivo 300'), points, closed: true });
  const [id] = f.run('room.create', { storeyId, point: { x: x0 + 3000, y: 2000 } });
  f.run('room.update', { roomId: id, number, name: 'Pokoj' });
  return id as Id;
}

/** Skříň zády nahoru: levý zadní roh v (x, back); šířka odliší druh. */
const cab = (f: Fixture, x: number, back: number, width: number, o: Record<string, unknown> = {}) => {
  const depth = (o.depth as number | undefined) ?? 600;
  return f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(x, back - depth),
    ...{ width, height: 2000, depth, doors: 2 },
    ...o,
  })[0] as Id;
};
const chair = (f: Fixture, x: number, y: number) =>
  f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(x, y) })[0] as Id;
const markOf = (f: Fixture, id: Id) => furnitureMarks(f.model).get(id);
const marks = (f: Fixture, ids: readonly Id[]) => ids.map((id) => markOf(f, id));
const tagAll = (f: Fixture, p: Record<string, unknown> = { storeyId: f.storeyId }) =>
  f.run('label.addAll', p);
const labels = (f: Fixture) =>
  Object.values(f.model.drafts).map((d) => (liveDraft(f.model, d).shape as { text: string }).text);

describe(`${P}: Popsat nábytek`, () => {
  it(`${P} 1: skříně vložené na přeskáčku a po mazání jsou za sebou bez mezer; Zpět vrátí čísla i popisky`, () => {
    const f = fixture();
    room(f, 0, '101');
    const c = cab(f, 3000, 3700, 700);
    const gone = cab(f, 4500, 3700, 500);
    const a = cab(f, 300, 3700, 800);
    const b = cab(f, 1500, 3700, 800);
    f.run('selection.delete', { cabinetIds: [gone] });
    expect(marks(f, [a, b, c])).toEqual(['A03', 'A03', 'A01']);
    tagAll(f);
    expect(marks(f, [a, b, c])).toEqual(['A01', 'A01', 'A02']);
    expect(labels(f).sort()).toEqual(['A01', 'A01', 'A02']);
    f.editor.undo();
    expect(marks(f, [a, b, c])).toEqual(['A03', 'A03', 'A01']);
    expect(labels(f)).toEqual([]);
  });

  it(`${P} 1: popsaná místnost začíná od A01, skříně mimo ni ustoupí`, () => {
    const f = fixture();
    room(f, 0, '101');
    const second = room(f, 8000, '102');
    const out = [cab(f, 300, 3700, 800), cab(f, 1500, 3700, 700)];
    const inside = [cab(f, 8300, 3700, 500), cab(f, 9500, 3700, 600)];
    expect(marks(f, [...out, ...inside])).toEqual(['A01', 'A02', 'A03', 'A04']);
    tagAll(f, { storeyId: f.storeyId, roomId: second });
    expect(marks(f, inside)).toEqual(['A01', 'A02']);
    expect(new Set(marks(f, out))).toEqual(new Set(['A03', 'A04']));
    expect(labels(f)).toHaveLength(2);
  });

  it(`${P} 2: řada u stěny zleva doprava při různé hloubce, další řady po směru hodin, volné nakonec`, () => {
    const f = fixture();
    room(f, 0, '101');
    const island = cab(f, 2500, 2300, 1000);
    // Pravá stěna (čelo doleva): při pohledu na čela je vlevo horní kus.
    const right = [600, 650].map((w, i) => {
      const y = 2700 - i * 900;
      return cab(f, 0, 0, w, { point: vec(5100, y), angle: -90 });
    });
    const left = cab(f, 0, 0, 720, { point: vec(900, 1000), angle: 90 });
    const bottom = cab(f, 0, 0, 740, { point: vec(3000, 900), angle: 180 });
    const top = [
      cab(f, 2600, 3700, 500, { depth: 560 }),
      cab(f, 500, 3700, 800, { depth: 300 }),
      cab(f, 1300, 3700, 700, { depth: 620 }),
      cab(f, 2000, 3700, 600, { depth: 350, elevation: 1400, height: 600 }),
    ] as const;
    tagAll(f);
    const order = [top[1], top[2], top[3], top[0], ...right, bottom, left, island];
    expect(marks(f, order)).toEqual(['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09']);
  });

  it(`${P} 2: podlaží odspodu, místnosti podle čísla (2 před 10), kusy mimo místnost po nich`, () => {
    const f = fixture();
    const [up] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const above = cab(f, 300, 3700, 400, { storeyId: up });
    room(f, 0, '10');
    room(f, 8000, '2');
    const outside = cab(f, 20000, 3700, 500);
    const ten = cab(f, 300, 3700, 600);
    const two = cab(f, 8300, 3700, 700);
    f.run('furniture.renumberMarks', {});
    expect(marks(f, [two, ten, outside, above])).toEqual(['A01', 'A02', 'A03', 'A04']);
  });

  it(`${P} 2: v pohledu zleva doprava, i když se dívá proti pořadí v půdorysu`, () => {
    const f = fixture();
    const ids = [500, 600, 700].map((w, i) => cab(f, i * 1000, 3000, w));
    const [sectionId] = f.run('section.create', {
      start: vec(4000, 4500),
      end: vec(-1000, 4500),
      direction: 'left',
      kind: 'elevation',
    });
    tagAll(f, { sectionId });
    expect(marks(f, ids)).toEqual(['A03', 'A02', 'A01']);
    expect(labels(f)).toEqual(expect.arrayContaining(['A01', 'A02', 'A03']));
  });

  it(`${P} 3: popsaný kus (i jen v pohledu) a ruční K1 i A12 si číslo nechají, nové dostanou volná`, () => {
    const f = fixture();
    const [k1, a12, tagged] = [cab(f, 0, 3000, 500), cab(f, 1000, 3000, 600), cab(f, 4000, 3000, 700)];
    f.run('furniture.setMark', { elementId: k1, mark: 'K1' });
    f.run('furniture.setMark', { elementId: a12, mark: 'A02' });
    const [sectionId] = f.run('section.create', {
      start: vec(-1000, 0),
      end: vec(9000, 0),
      direction: 'left',
      kind: 'elevation',
    });
    f.run('label.add', { elementIds: [tagged], sectionId });
    const was = markOf(f, tagged);
    const n1 = cab(f, 3000, 3000, 900);
    const n2 = cab(f, 2000, 3000, 800);
    tagAll(f);
    expect(marks(f, [k1, a12, tagged])).toEqual(['K1', 'A02', was]);
    const free = ['A01', 'A02', 'A03', 'A04', 'A05'].filter((x) => x !== 'A02' && x !== was);
    expect(marks(f, [n2, n1])).toEqual(free.slice(0, 2));
  });

  it(`${P} 3: prázdné označení ruční zápis zruší a číslování kus zase zařadí`, () => {
    const f = fixture();
    const a = cab(f, 0, 3000, 500);
    const n = chair(f, 500, 1000);
    f.run('furniture.setMark', { elementId: a, mark: 'K1' });
    f.run('furniture.setMark', { elementId: n, mark: 'N07' });
    tagAll(f);
    expect(marks(f, [a, n])).toEqual(['K1', 'N07']);
    f.run('furniture.setMark', { elementId: a, mark: '' });
    f.run('furniture.setMark', { elementId: n, mark: '' });
    expect(marks(f, [a, n])).toEqual(['A01', 'N01']);
    expect(f.model.cabinets[a]?.manualMark).toBeUndefined();
    expect(f.model.items[n]?.manualMark).toBeUndefined();
  });

  it(`${P} 3: vymazání zruší ruční zápis všem stejným skříním, i když dostanou totéž číslo (kontrola rozdílu)`, () => {
    for (const command of ['furniture.setMark', 'cabinet.update']) {
      const f = fixture();
      const ids = [cab(f, 1000, 3000, 500), cab(f, 2000, 3000, 500)];
      f.run('furniture.setMark', { elementId: ids[0], mark: 'A01' });
      const key = command === 'cabinet.update' ? 'cabinetId' : 'elementId';
      f.run(command, { [key]: ids[0], mark: '' });
      expect(marks(f, ids)).toEqual(['A01', 'A01']);
      expect(ids.map((id) => f.model.cabinets[id]?.manualMark)).toEqual([undefined, undefined]);
      const first = cab(f, 0, 3000, 700);
      f.run('furniture.renumberMarks', {});
      expect(marks(f, [first, ...ids])).toEqual(['A01', 'A02', 'A02']);
    }
  });

  it(`${P} 3: předmět v propojené instanci skupiny si po úpravě jiné instance číslo nechá (kontrola rozdílu)`, () => {
    const f = fixture();
    const [w] = f.run('wall.chain', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      points: [vec(0, 5000), vec(2000, 5000)],
    });
    const n = [chair(f, 500, 1000), chair(f, 1500, 1000)];
    const [g] = f.run('group.create', { memberIds: [w, ...n] });
    f.run('selection.copy', { wallIds: [w], itemIds: n, vector: { x: 5000, y: 0 } });
    const second = () =>
      allFurnitureFacts(f.model)
        .filter((x) => x.center.x > 4000)
        .sort((a, b) => a.center.x - b.center.x);
    f.run('furniture.setMark', { elementId: second()[0]!.id, mark: 'N07' });
    const was = second();
    // Obsah první instance: jedna židle se posune a jedna přibude.
    f.run('selection.move', { itemIds: [n[1]], vector: { x: 300, y: 0 } });
    f.run('group.setMembers', { groupId: g, add: [chair(f, 1200, 2500)] });
    const now = second();
    expect(now).toHaveLength(3);
    expect(now[0]!.id).not.toBe(was[0]!.id);
    expect(now[0]!.mark).toBe('N07');
    expect(f.model.items[now[0]!.id]?.manualMark).toBe(true);
    expect(now[2]!.mark).toBe(was[1]!.mark);
    const all = [...furnitureMarks(f.model).values()];
    expect(new Set(all).size).toBe(all.length);
  });

  it(`${P} 3: ruční označení platí pro všechny stejné skříně; po úpravě dostane kus číslo řady`, () => {
    const f = fixture();
    const [a, b] = [cab(f, 0, 3000, 500), cab(f, 1000, 3000, 500)];
    f.run('furniture.setMark', { elementId: a, mark: 'K1' });
    const c = cab(f, 2000, 3000, 500);
    expect([a, b, c].map((id) => f.model.cabinets[id]?.manualMark)).toEqual([true, true, true]);
    f.run('cabinet.setCorpus', { cabinetId: a, width: 900 });
    expect(markOf(f, a)).toBe('A01');
    expect(f.model.cabinets[a]?.manualMark).toBeUndefined();
    f.run('furniture.renumberMarks', {});
    expect(marks(f, [a, b, c])).toEqual(['A01', 'K1', 'K1']);
  });
});

describe(`${P}: Přečíslovat, sestavy a knihovna`, () => {
  /** Skříň, linka (sestava dvou kusů), skříň a dvě židle; vložené odzadu. */
  function scene() {
    const f = fixture();
    const last = cab(f, 3000, 3000, 900);
    const base = [600, 500].map((w, i) => cab(f, 1000 + i * 600, 3000, w));
    const [as] = f.run('assembly.create', { memberIds: base, name: 'Linka' });
    const first = cab(f, 0, 3000, 800);
    const chairs = [chair(f, 3000, 1000), chair(f, 500, 1000)];
    return { f, first, base, as: as as Id, last, chairs };
  }

  it(`${P} 4, 5: přečíslování zařadí sestavu do řady A, předměty do N; popisky i výpis totéž; jedno Zpět`, () => {
    const { f, first, base, as, last, chairs } = scene();
    tagAll(f);
    const extra = cab(f, -1000, 3000, 700);
    f.run('furniture.setMark', { elementId: last, mark: 'K1' });
    const before = marks(f, [extra, first, ...base, last, ...chairs]);
    f.run('furniture.renumberMarks', {});
    const now = ['A01', 'A02', 'A03.1', 'A03.2', 'K1', 'N02', 'N01'];
    expect(marks(f, [extra, first, ...base, last, ...chairs])).toEqual(now);
    expect(f.model.furnitureAssemblies[as]?.mark).toBe('A03');
    expect(labels(f).sort()).toEqual(now.slice(1).sort());
    const [id] = f.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    const rows = computeSchedule(f.model, f.model.schedules[id as Id]!).rows.filter((r) => r.kind === 'item');
    expect(rows.map((r) => r.cells.mark)).toEqual(expect.arrayContaining(now));
    f.editor.undo();
    f.editor.undo();
    expect(marks(f, [extra, first, ...base, last, ...chairs])).toEqual(before);
  });

  it(`${P} 5: Popsat dá sestavě jedno číslo v pořadí a jejím kusům podřízená`, () => {
    const { f, first, base, last, chairs } = scene();
    tagAll(f);
    expect(marks(f, [first, ...base, last])).toEqual(['A01', 'A02.1', 'A02.2', 'A03']);
    expect(marks(f, chairs)).toEqual(['N02', 'N01']);
  });

  it(`${P} 6: číslo ani ruční označení projektu do knihovny nejde a z knihovny se nepřebere`, () => {
    const p = project(1);
    const box = { storeyId: p.storeyId, height: 2000, depth: 600 };
    const [a] = p.run('cabinet.create', { ...box, point: { x: 0, y: 0 }, width: 800, mark: 'K9' });
    const pack = (id: Id) =>
      p.query<{ package: { model: Record<string, Record<Id, { mark?: string; manualMark?: true }>> } }>(
        'atypLibrary.pack',
        { id },
      ).package.model;
    const saved = Object.values(pack(a as Id).cabinets!)[0]!;
    expect([saved.mark, saved.manualMark]).toEqual(['', undefined]);
    const [b] = p.run('cabinet.create', { ...box, point: { x: 900, y: 0 }, width: 500 });
    const [as] = p.run('assembly.create', { memberIds: [a, b] });
    const packed = pack(as as Id);
    expect(Object.values(packed.furnitureAssemblies!).map((x) => x.mark)).toEqual(['']);
    expect(Object.values(packed.cabinets!).map((x) => x.mark)).toEqual(['', '']);
  });

  it(`${P} 1: přečíslování instance skupiny nerozpojí a obě instance mají stejná čísla`, () => {
    const f = fixture();
    const [a, b] = [cab(f, 1000, 3000, 500), cab(f, 0, 3000, 600)];
    const [w] = f.run('wall.chain', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      points: [vec(0, 5000), vec(2000, 5000)],
    });
    f.run('group.create', { memberIds: [a, b, w] });
    f.run('selection.copy', { wallIds: [w], cabinetIds: [a, b], vector: { x: 5000, y: 0 } });
    const types = () => Object.values(f.model.groups).map((x) => x.typeId);
    const was = types();
    expect(was).toHaveLength(2);
    tagAll(f);
    expect(types()).toEqual(was);
    const by = [...allFurnitureFacts(f.model)].sort((x, y) => x.center.x - y.center.x);
    expect(by.map((x) => x.mark)).toEqual(['A01', 'A02', 'A01', 'A02']);
  });
});

it('fronta-nalezu ZN2812-2: linka dostane další volné číslo, její skříňky ho nespotřebují; stojící kusy se nemění', () => {
  const f = fixture();
  const cabinet = (x: number, width: number) =>
    f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: { x, y: 5000 }, width, height: 2000, depth: 600 },
    })[0]!;
  const mark = (id: string) => (f.model.cabinets[id] ?? f.model.furnitureAssemblies[id])!.mark;
  const row = (y: number, width: number) =>
    f.run('assembly.createRow', { kind: 'kitchen', storeyId: f.storeyId, point: { x: 0, y }, width });
  const first = cabinet(0, 700);
  const [line, member] = row(0, 2400);
  const next = cabinet(2000, 800);
  const [other] = row(9000, 3000);
  expect([first, line!, member!, next, other!].map(mark)).toEqual(['A01', 'A02', 'A02.1', 'A03', 'A04']);
});
