// Popiska nábytku v kolečku (zadání uživatele 2026-12-22, STAV-interier „Popiska nábytku v kolečku“ 1–8).
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { keepLabels } from '../group/follow.ts';
import { leafMembers } from '../group/members.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { fixture } from '../testing/fixture.ts';
import { composedWidth } from '../label/text-width.ts';
import type { TagShape } from './tag.ts';
import { pieceFootprint } from './facts.ts';
import { pieceOutline } from './piece-outline.ts';
import {
  cab,
  add,
  shape,
  center,
  beside,
  change,
  move,
  drawn,
  radius,
  offOutline,
} from '../testing/furniture-tag.ts';

const P = 'STAV-interier Popiska nábytku v kolečku';

describe(`${P}: vzhled`, () => {
  it(`${P} 1: nová popiska je kolečko na středu kusu s označením, bez odkazové čáry`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    const c = center(f, a);
    const d = drawn(f, l);
    expect(shape(f, l)).toMatchObject({ elbow: c, tip: c, text: 'A01' });
    expect(d.all.map((p) => p.source.role)).toEqual([SYMBOL_MASK_ROLE, 'kolečko popisky', 'text']);
    expect(d.texts[0]).toMatchObject({ text: 'A01', at: c, align: 'center' });
    // Průměr jako kroužek okna O01 (8 mm na papíře) v každém měřítku.
    expect((2 * radius(d.ring)) / d.scale).toBeCloseTo(8);
    f.run('view.setScale', { viewId: f.viewId, scale: 20 });
    expect((2 * radius(drawn(f, l).ring)) / 20).toBeCloseTo(8);
  });

  it(`${P} 1: pero a barvu dá funkce grafiky, vlastní pero a barvu textu typ popisky`, () => {
    const f = fixture();
    const l = add(f, cab(f, 0));
    change(f, { pen: 4, textColor: '#aa0000' });
    expect(drawn(f, l).ring.stroke).toMatchObject({ pen: 4 });
    expect(drawn(f, l).texts[0]!.color).toBe('#aa0000');
    expect(() => f.run('draft.update', { draftIds: [l], pen: 3 })).toThrow(/labelType/);
  });

  it(`${P} 2: delší označení kolečko zvětší nebo protáhne, text z něj nevyčnívá`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    f.run('furniture.setMark', { elementId: a, mark: 'KUCHYNE-12' });
    const d = drawn(f, l);
    expect(composedWidth('KUCHYNE-12', 2.5) / 2).toBeLessThan(radius(d.ring) / d.scale);
    // I větší písmo popisky.
    f.run('furniture.setMark', { elementId: a, mark: 'A01' });
    change(f, { textHeight: 6 });
    expect(radius(drawn(f, l).ring) / d.scale).toBeGreaterThan(composedWidth('A01', 6) / 2);
  });

  it(`${P} 7: další údaje jsou v řádcích vedle kolečka, označení zůstane uvnitř`, () => {
    const f = fixture();
    const a = cab(f, 0, 300, { name: 'Šatní skříň' });
    const l = add(f, a);
    beside(f, l, '{Název}', '{Rozměry}');
    const d = drawn(f, l);
    expect(d.texts.map((t) => t.text)).toEqual(['A01', 'Šatní skříň', '800 × 600 × 2000']);
    const right = Math.max(...d.ring.points.map((p) => p.x));
    for (const t of d.texts.slice(1)) {
      expect(t.align).toBe('left');
      expect(t.at.x).toBeGreaterThan(right);
    }
    expect(d.texts[1]!.at.y).toBeGreaterThan(d.texts[2]!.at.y);
    // Vlevo od kusu jdou řádky na druhou stranu, ať přes ně nevede čára.
    move(f, { draftIds: [l] }, -1500, 0);
    expect(drawn(f, l).texts[1]!.align).toBe('right');
  });
});

describe(`${P}: odkazová čára`, () => {
  it(`${P} 3: mimo obrys se čára objeví od okraje kolečka k obrysu, po návratu zmizí`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    move(f, { draftIds: [l] }, 200, -1500);
    const d = drawn(f, l);
    const [from, to] = d.leader!.points as [Vec2, Vec2];
    const c = shape(f, l).elbow;
    expect(Math.hypot(from.x - c.x, from.y - c.y)).toBeCloseTo(radius(d.ring), 0);
    expect(offOutline(to, pieceFootprint(f.model, a)!.outline)).toBeLessThan(0.01);
    move(f, { draftIds: [l] }, -200, 1500);
    expect(drawn(f, l).leader).toBeUndefined();
  });

  it(`${P} 3: rozhoduje obrys natočeného kusu, ne jeho obálka`, () => {
    const f = fixture();
    const a = cab(f, 0, 0, { width: 2400, angle: 45 });
    const l = add(f, a);
    const { outline } = pieceFootprint(f.model, a)!;
    const xs = outline.map((p) => p.x);
    const ys = outline.map((p) => p.y);
    // Roh obálky je mimo natočený obrys.
    const corner = vec(Math.min(...xs) + 100, Math.max(...ys) - 100);
    expect(pointInPolygon(corner, outline)).toBe(false);
    f.run('view.setScale', { viewId: f.viewId, scale: 20 });
    f.run('draft.setVertex', { draftId: l, index: 0, point: corner });
    const d = drawn(f, l);
    expect(d.leader).toBeDefined();
    expect(offOutline(d.leader!.points[1]!, outline)).toBeLessThan(0.01);
  });

  it(`${P} 3: kus ve skupině – popiska jde se skupinou i s úpravou v jiné instanci`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const wall = f.line(vec(-500, 3000), vec(2000, 3000));
    const [g] = f.run('group.create', { memberIds: [wall, a], name: 'Šatna' });
    f.run('group.copy', { groupId: g, vector: { x: 4000, y: 0 } });
    const other = () => Object.keys(f.model.cabinets).find((id) => id !== a)!;
    const l = add(f, other());
    move(f, { draftIds: [l] }, 0, -1500);
    expect(drawn(f, l).leader).toBeDefined();
    // Úprava první instance vymění kusy druhé; popiska patří náhradě a dál ukazuje živé označení.
    f.run('cabinet.setCorpus', { cabinetId: a, width: 1000 });
    f.run('furniture.setMark', { elementId: a, mark: 'K1' });
    expect(shape(f, l).link?.elementId).toBe(other());
    expect(drawn(f, l).texts[0]!.text).toBe('K1');
    expect(shape(f, l).elbow.x).toBeCloseTo(center(f, other()).x);
    expect(drawn(f, l).leader).toBeDefined();
  });

  it(`${P} 5: průmět kusu se v pohledu počítá znovu, jen když se změní kus, podlaží nebo střecha`, () => {
    const f = fixture();
    const a = cab(f, 1000, 2000);
    const [s] = f.run('section.create', {
      ...{ start: vec(0, 0), end: vec(4000, 0), direction: 'left', kind: 'elevation', name: 'P' },
    }) as [Id];
    const now = () => pieceOutline(f.model, a, { kind: 'section', sectionId: s });
    const first = now();
    f.line(vec(-3000, -5000), vec(3000, -5000));
    cab(f, 2500, 2000);
    expect(now()).toBe(first);
    move(f, { cabinetIds: [a] }, 500, 0);
    expect(now()!.center.x).toBeCloseTo(first!.center.x + 500);
    const moved = now();
    f.run('storey.update', { storeyId: f.storeyId, elevation: 1000 });
    expect(now()!.center.y).toBeCloseTo(moved!.center.y + 1000);
  });

  it(`${P} 5: instance, do které se změna nepřenesla, má popisky dál na svých kusech (kontrola rozdílu)`, () => {
    const f = fixture();
    const ids = [f.line(vec(-500, 3000), vec(3000, 3000)), cab(f, 0), cab(f, 1500)];
    const [g] = f.run('group.create', { memberIds: ids, name: 'Šatna' }) as [Id];
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } }) as [Id];
    const order = leafMembers(f.model, g2);
    const l = add(f, order[2] as Id);
    // Ve zdroji zmizela první skříň, kusy cíle zůstaly na místě.
    const source = { ...f.model.groups[g]!, memberIds: [ids[0], ids[2]] as Id[] };
    const m = { ...f.model, groups: { ...f.model.groups, [g]: source } };
    expect(
      (keepLabels(m, ids as Id[], order, g, g2, sequentialIds(9)).drafts[l]!.shape as TagShape).link!
        .elementId,
    ).toBe(order[2]);
  });

  it(`${P} 3: v řezu i pohledu platí obrys průmětu kusu`, () => {
    for (const kind of ['elevation', 'section']) {
      const f = fixture();
      const a = cab(f, 1000, 2000);
      const y = kind === 'section' ? center(f, a).y : 0;
      const [s] = f.run('section.create', {
        ...{ start: vec(0, y), end: vec(4000, y), direction: 'left', kind, name: 'P' },
      }) as [Id];
      const l = add(f, a, s);
      expect(f.model.drafts[l]!.owner).toEqual({ kind: 'section', sectionId: s });
      const at = drawn(f, l, s);
      expect(at.leader).toBeUndefined();
      expect(at.texts[0]!.at.y).toBeCloseTo(1000, 0);
      move(f, { draftIds: [l] }, 0, 0, 2000);
      const up = drawn(f, l, s);
      expect(up.leader!.points[1]!.y).toBeCloseTo(2000, 0);
      move(f, { draftIds: [l] }, 0, 0, -2000);
      expect(drawn(f, l, s).leader).toBeUndefined();
    }
  });

  it(`${P} 4: čáru jde vypnout víc popiskám najednou, vypnutá zůstane i po posunu; zapnutí ji vrátí`, () => {
    const f = fixture();
    const ls = [cab(f, 0), cab(f, 1500), cab(f, 3000)].map((id) => add(f, id));
    move(f, { draftIds: ls }, 0, -1500);
    f.run('draft.update', { draftIds: ls.slice(0, 2), leader: false });
    move(f, { draftIds: ls }, 100, -300);
    expect(ls.map((l) => !!drawn(f, l).leader)).toEqual([false, false, true]);
    // Změna údajů ani posun kusu vypnutí nezruší.
    const link = shape(f, ls[0]!).link!;
    beside(f, ls[0]!, '{Rozměry}');
    move(f, { cabinetIds: [link.elementId] }, 0, 500);
    expect(drawn(f, ls[0]!).leader).toBeUndefined();
    f.run('draft.update', { draftIds: ls, leader: true });
    expect(ls.every((l) => drawn(f, l).leader)).toBe(true);
  });

  it(`${P} 4: obyčejné popisce vypnutí čáry nic neudělá a její vzhled se nemění`, () => {
    const f = fixture();
    const plain = { kind: 'label', tip: vec(0, 0), elbow: vec(500, 500), text: 'pozn.', height: 2.5 };
    const [l] = f.run('draft.create', { storeyId: f.storeyId, shape: plain }) as [Id];
    f.run('draft.update', { draftIds: [l], leader: false });
    expect(shape(f, l)).toEqual(plain);
    expect(drawn(f, l).all.map((p) => p.source.role)).toEqual(['kresba 2D', 'tečka popisky', 'text']);
  });
});
