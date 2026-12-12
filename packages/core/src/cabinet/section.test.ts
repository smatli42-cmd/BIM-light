// Nábytek N2a – skříň v pohledu a řezu (navrh-nabytek-na-miru 4, N2; vzor výkresu kap. 3a): pohled na čelo
// s úhlopříčkami otevírání (čáry z rohů u pantů, vrchol uprostřed strany úchytky – připomínka uživatele 2026-12-11) a policemi za dvířky čárkovaně, svislý řez s dílci
// proříznutými každý zvlášť.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { sectionStairs } from '../section/stairs.ts';
import { fixture } from '../testing/fixture.ts';

const N = 'navrh-nabytek N2a';

function scene(kind: 'elevation' | 'section') {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 820,
    height: 1500,
    depth: 280,
    plinth: 80,
    shelves: 2,
    doors: 2,
  });
  // Pohled zepředu (čelo je na y = 0, skříň sahá do +y); řez napříč středem skříně.
  const line =
    kind === 'elevation'
      ? { start: vec(-500, -1000), end: vec(1500, -1000) }
      : { start: vec(410, -1000), end: vec(410, 1000) };
  const [sid] = f.run('section.create', { ...line, direction: 'left', kind });
  return { f, id: id as string, sid: sid as string };
}

describe(N, () => {
  it(`${N} 1: pohled na čelo – dvě značky otevírání s vrcholem u úchytky, police za dvířky čárkovaně`, () => {
    const { f, id, sid } = scene('elevation');
    const ps = drawSection(f.model, sid).primitives.filter((p) => p.source.elementId === id);
    const marks = ps.filter((p) => p.source.role.startsWith('otevírání'));
    expect(marks).toHaveLength(2);
    for (const m of marks) {
      if (m.kind !== 'line') continue;
      const [a, apex, b] = m.points;
      expect(a!.x).toBeCloseTo(b!.x, 6);
      expect(apex!.x).not.toBeCloseTo(a!.x, 0);
      expect(m.stroke.lineType).toBe('dashed-fine');
    }
    const hidden = ps.filter((p) => p.source.role.startsWith('skrytý dílec'));
    expect(hidden.length).toBeGreaterThanOrEqual(2);
    for (const h of hidden) if (h.kind === 'line') expect(h.stroke.lineType).not.toBe('solid');
  });

  it(`${N} 2: svislý řez – každý proříznutý dílec je samostatný řezaný kus, značky otevírání v řezu nejsou`, () => {
    const { f, id, sid } = scene('section');
    const s = f.model.sections[sid]!;
    const { cut } = sectionStairs(f.model, s, effectiveFrame(f.model.sectionPresets, s));
    const mine = cut.filter((c) => c.elementId === id).flatMap((c) => c.pieces);
    // Řez středem: dno, strop, sokl, 2 police, záda, obě dvířka (spára mezi nimi je 3 mm vedle) – aspoň 6 kusů.
    expect(mine.length).toBeGreaterThanOrEqual(6);
    const ps = drawSection(f.model, sid).primitives.filter((p) => p.source.elementId === id);
    expect(ps.some((p) => p.source.role.startsWith('otevírání'))).toBe(false);
  });

  it(`${N} 3 (připomínka uživatele 2026-12-11): závěs vpravo – čáry z rohů u pantů (vpravo), vrchol vlevo u úchytky; zezadu značka není`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 500,
      height: 1000,
      depth: 300,
      doors: 1,
      hinge: 'right',
    });
    const [front] = f.run('section.create', {
      start: vec(-500, -1000),
      end: vec(1000, -1000),
      direction: 'left',
      kind: 'elevation',
    });
    const mark = drawSection(f.model, front as string).primitives.find(
      (p) => p.source.elementId === id && p.source.role.startsWith('otevírání'),
    );
    if (mark?.kind !== 'line') throw new Error('chybí značka');
    const [a, apex] = mark.points;
    expect(apex!.x).toBeLessThan(a!.x);
    const [back] = f.run('section.create', {
      start: vec(1000, 1000),
      end: vec(-500, 1000),
      direction: 'left',
      kind: 'elevation',
    });
    const behind = drawSection(f.model, back as string).primitives;
    expect(behind.some((p) => p.source.elementId === id && p.source.role.startsWith('otevírání'))).toBe(
      false,
    );
  });

  it(`${N} 4 (kontrola rozdílu): police v otevřené nice pod dvířky je vidět plně, ne čárkovaně`, () => {
    const { f, id, sid } = scene('elevation');
    const c = f.model.cabinets[id]!;
    // Pravá dvířka jen nahoře (od výšky 1000): dolní police je vpravo v otevřené nice, i když obálka
    // obojích dvířek celou skříň kryje.
    const right = c.boards.filter((b) => b.role === 'door').reduce((a, b) => (b.x > a.x ? b : a));
    f.run('cabinet.setBoard', { cabinetId: id, boardId: right.id, z: 1000, width: 500 });
    const hidden = drawSection(f.model, sid)
      .primitives.filter((p) => p.source.elementId === id && p.source.role.startsWith('skrytý dílec'))
      .map((p) => p.source.role.replace('skrytý dílec ', ''));
    const shelves = f.model.cabinets[id]!.boards.filter((b) => b.role === 'shelfAdjustable');
    const low = shelves.reduce((a, b) => (b.z < a.z ? b : a));
    expect(hidden).not.toContain(low.id);
  });
});

describe('připomínka uživatele 2026-12-11 / 5 – zásuvky v pohledu', () => {
  it('připomínka 5: čelo zásuvky v pohledu – úhlopříčky do kříže (dvě čáry roh–roh)', () => {
    const { f, id, sid } = scene('elevation');
    f.run('cabinet.setCorpus', { cabinetId: id, depth: 500 });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 2 });
    const ps = drawSection(f.model, sid).primitives.filter((p) => p.source.elementId === id);
    const marks = ps.filter((p) => p.kind === 'line' && p.source.role.startsWith('otevírání'));
    expect(marks).toHaveLength(4);
    for (const m of marks) if (m.kind === 'line') expect(m.points).toHaveLength(2);
    // Korpusy zásuvek jsou za čely – čárkovaně (kontrola rozdílu).
    const boxes = new Set(
      f.model.cabinets[id]!.boards.filter((b) => b.role === 'drawerBox').map((b) => b.id),
    );
    const hidden = ps.filter((p) => p.source.role.startsWith('skrytý dílec'));
    expect(hidden.some((h) => [...boxes].some((b) => h.source.role.endsWith(b)))).toBe(true);
  });
});
