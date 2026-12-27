// Velká kresba editoru skříně podle schválené makety okna: řezy a kóty se počítají z dílců jádra a výřez
// ukazuje skříň v její vlastní soustavě, i když v domě stojí natočená.
import {
  boardBox,
  buildSample,
  drawCabinetEditorView,
  elementInfo,
  findSample,
  railBox,
  sequentialIds,
  viewMap,
  type Id,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { cutCabinet, pickedLeaves, withCut } from '../../session/cabinet-cut.ts';
import { Session } from '../../session/session.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { menuStage, perSpace } from '../cabinet-menu/stage.ts';
import { card } from '../hover-card-data.ts';
import { LocalViewport } from './local-viewport.ts';
import { stageBox } from './stage-look.ts';
import { frontCut, localSolids } from './solid-shapes.ts';
import { dimLabels, viewDims } from './view-dims.ts';
import { columnSpans, drawnByCore, legBoxes, planShapes, sectionShapes } from './view-shapes.ts';

const P = 'navrh-revize-rozhrani R7 / velká kresba editoru skříně (maketa okna)';

/** Skříňka z makety: pár dvířek se třemi policemi, vedle tři zásuvky; v domě natočená o `angle`. */
function mock(angle = 0) {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { width: 1000, height: 900, depth: 450, plinth: 80, angle };
  const r = s.run('cabinet.create', { storeyId, point: { x: 700, y: 300 }, ...size });
  const id = (r.ok ? r.created[0] : '') as Id;
  const run = (name: string, p: Record<string, unknown>) => s.run(name, { cabinetId: id, ...p });
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 2 });
  run('cabinet.setSpace', { path: [0], front: 'doors', shelves: 3 });
  run('cabinet.setSpace', { path: [1], front: 'drawers', drawers: 3 });
  return { s, id, run, c: () => s.model.cabinets[id]! };
}

const find = (key: string, mark: string) => {
  const m = buildSample(findSample(key)!, sequentialIds());
  return [m, Object.values(m.cabinets).find((x) => x.mark === mark)!] as const;
};

describe('velká kresba editoru skříně', () => {
  it('STAV-nabytek-atyp / A2 skutečný tvar tyče 1–3: řez editoru průřezem profilu, půdorys hranami a držáky', () => {
    const { s, c, run } = mock();
    const rails = (profileId: string | null) =>
      run('cabinet.setRails', { path: [0], rails: [{ id: 't1', kind: 'fixed', z: 700, profileId }] });
    const cut = () => {
      const m = s.model;
      return sectionShapes(withCut(c(), 0), localSolids(m, c()), [], m).filter((r) => r.fitting);
    };
    rails(null);
    // Ovál 15 × 30, ne obdélník.
    expect(cut()).toHaveLength(1);
    expect(cut()[0]!.poly!.length).toBeGreaterThan(12);
    const tube = s.run('profile.create', { form: 'tube', dims: { d: 30, t: 2 }, name: 'Trubka' });
    rails(tube.ok ? tube.created[0]! : null);
    expect(cut()).toHaveLength(1);
    expect(cut()[0]!.holes).toHaveLength(1);
    const plan = planShapes(c(), 0, localSolids(s.model, c()), [], s.model);
    const box = railBox(c(), 'rail:0:t1')!;
    const inPlan = plan.filter((r) => r.dash && r.z0 >= box.y - 20 && r.z1 <= box.y + box.dy + 20);
    expect(inPlan).toHaveLength(3);
    expect(inPlan[0]).toMatchObject({ z0: box.y, z1: box.y + box.dy });
  });

  it(`${P}: řez jde vybranou přihrádkou – police, čelo vlevo, záda vpravo; posunutý řez má přednost`, () => {
    const { s, c, id, run } = mock();
    expect(sectionShapes(withCut(c(), 0)).filter((r) => r.light)).toHaveLength(3);
    const door = boardBox(c().boards.find((b) => b.role === 'door')!);
    expect(sectionShapes(withCut(c(), 0)).some((r) => r.x0 === door.y && r.z1 === door.z + door.dz)).toBe(
      true,
    );
    pickSpaces(s, id, [[1]]);
    expect(pickedLeaves(c())).toEqual([1]);
    expect(cutCabinet(c()).editorCut).toBeGreaterThan(500);
    run('cabinet.setEditorCut', { at: 100 });
    expect(cutCabinet(c())).toBe(c());
    pickSpaces(s, id, []);
  });

  it(`${P}: půdorys řeže svislé desky, ne police; kóty jsou světlé šířky, celek a výška`, () => {
    const { s, c } = mock();
    const sides = planShapes(c(), 0).filter((r) => r.x1 - r.x0 < 20);
    expect(sides).toHaveLength(3);
    const spans = columnSpans(c()).map(([a, b]) => Math.round(b - a));
    expect(spans).toHaveLength(2);
    const dims = viewDims(s.model, c(), 'front', stageBox(s.model, c(), 'front'));
    expect(dims.map((d) => d.value)).toEqual([...spans, 1000, 900]);
    expect(dims.map((d) => d.target?.kind ?? null)).toEqual([null, null, 'width', 'height']);
    expect(dimLabels(dims, { x: 0, y: 0, k: 1 }, 1)).toHaveLength(2);
    const of = (k: 'section' | 'plan') => viewDims(s.model, c(), k, stageBox(s.model, c(), k));
    expect(of('section').map((d) => [d.value, d.target?.kind])).toEqual([
      [450, 'auto'],
      [900, 'height'],
    ]);
    expect(of('plan').map((d) => [d.value, d.target?.kind])).toEqual([
      [1000, 'width'],
      [450, 'depth'],
    ]);
  });

  it('nález koordinátora 2026-12-27 / kóty editoru: příčka uvnitř pole má kóty obou polovin', () => {
    const { s, c, id, run } = mock();
    const [a, b] = columnSpans(c());
    run('cabinet.stepInside', { cabinetId: id, kind: 'divider', paths: [[0]] });
    const now = columnSpans(c());
    expect(now).toHaveLength(3);
    expect(now[0]![1] - now[0]![0]).toBeCloseTo((a![1] - a![0] - 18) / 2);
    expect(now[2]).toEqual(b);
    // Příčka jen v horní polovině pole se kótuje také.
    s.undo();
    run('cabinet.stepInside', { cabinetId: id, kind: 'fixedShelf', paths: [[1]] });
    run('cabinet.stepInside', { cabinetId: id, kind: 'divider', paths: [[1, 0]] });
    expect(columnSpans(c())).toHaveLength(3);
  });

  it.each([0, 90, 30])(
    `${P}: skříň natočená o %i° leží v půdorysu čelem dole a převod tam a zpět sedí`,
    (angle) => {
      const { s, c } = mock(angle);
      const v = new LocalViewport();
      v.resize(800, 500);
      v.follow(s.model, c(), 'plan');
      v.fitBox(stageBox(s.model, c(), 'plan'));
      const map = viewMap(s.model, c(), 'plan');
      const [a, b, d] = [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 0, y: 450 },
      ].map((p) => v.toScreen(map.to(p))) as [Pt, Pt, Pt];
      expect(b.x - a.x).toBeCloseTo(1000 * v.s);
      expect(b.y).toBeCloseTo(a.y);
      expect(d.y).toBeCloseTo(a.y - 450 * v.s);
      const back = v.toWorld(b);
      expect(back.x).toBeCloseTo(map.to({ x: 1000, y: 0 }).x);
      expect(back.y).toBeCloseTo(map.to({ x: 1000, y: 0 }).y);
      expect(v.untouched()).toBe(true);
      v.zoomAt({ x: 100, y: 100 }, 1.5);
      expect(v.untouched()).toBe(false);
      expect(v.toScreen(v.toWorld({ x: 100, y: 100 })).x).toBeCloseTo(100);
    },
  );

  it(`${P}: vlastní kóta mimo skříň se do okna vejde`, () => {
    const { s, c, run } = mock();
    const points = [
      { x: 0, y: 0 },
      { x: 0, y: 900 },
    ];
    run('cabinet.addDim', { view: 'front', points, offset: -400 });
    expect(stageBox(s.model, c(), 'front').x0).toBeCloseTo(-400);
  });

  it(`${P}: skříň pod střechou je v kresbě seříznutá, i když šikminu nemá uloženou`, () => {
    const [m, a12] = find('nabytek', 'A12');
    expect(a12.slope).toBeUndefined();
    const top = (x: number) => {
      const cut = sectionShapes(a12, localSolids(m, a12)).filter((r) => r.poly);
      return Math.max(...cut.flatMap((r) => r.poly!).flatMap((p) => (Math.abs(p.x - x) < 1 ? [p.y] : [])));
    };
    expect(top(0)).toBeLessThan(a12.corpus!.height - 200);
    expect(top(600)).toBeGreaterThan(top(0) + 300);
    expect(frontCut(m, a12)!.frontLines.length).toBeGreaterThan(0);
    const { s, c } = mock();
    expect(frontCut(s.model, c())).toBeNull();
    expect(sectionShapes(c(), localSolids(s.model, c()))).toEqual(sectionShapes(c()));
    expect(planShapes(c(), 0, localSolids(s.model, c()))).toEqual(planShapes(c(), 0));
  });

  it(`${P}: výřez pro sifon je v řezu zad vidět; jádro kreslí jen čela s výřezem a ohýbané dílce`, () => {
    const [m, k2] = find('kuchyn', 'K2');
    const back = boardBox(k2.boards.find((b) => b.role === 'back')!);
    const inBack = sectionShapes(k2, localSolids(m, k2)).filter((r) => r.x0 >= back.y - 0.1 && !r.light);
    const solid = inBack.filter(
      (r) => Math.abs(r.x0 - back.y) < 0.1 && Math.abs(r.x1 - back.y - back.dy) < 0.1,
    );
    expect(solid.reduce((sum, r) => sum + r.z1 - r.z0, 0)).toBeLessThan(back.dz - 50);
    expect((['front', 'section', 'plan'] as const).map((k) => drawnByCore(k2, k))).toEqual([
      false,
      false,
      false,
    ]);
    expect(
      drawnByCore(
        {
          ...k2,
          boards: k2.boards.map((b) => ({ ...b, cutouts: k2.boards.find((x) => x.cutouts)!.cutouts! })),
        },
        'front',
      ),
    ).toBe(true);
  });

  it('průchod nábytkem 3: půdorys police a pultu bez korpusu není prázdný – kreslí ho jádro shora', () => {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0] as Id;
    for (const template of ['shelf-wall', 'shelf-floating', 'counter', 'wall-panel']) {
      const r = s.run('cabinet.createFromTemplate', { storeyId, point: { x: 0, y: 0 }, template });
      const c = s.model.cabinets[(r.ok ? r.created[0] : '') as Id]!;
      expect(drawnByCore(c, 'plan') || planShapes(c, 0).length > 0, template).toBe(true);
      expect(drawCabinetEditorView(s.model, c.id, 'plan').primitives.length, template).toBeGreaterThan(0);
    }
  });

  it('průchod nábytkem 3: karta pod myší nábytek pojmenuje označením a názvem, ne jen slovem Skříň', () => {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0] as Id;
    const r = s.run('cabinet.createTable', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 1600,
      depth: 800,
      height: 750,
    });
    const c = s.model.cabinets[(r.ok ? r.created[0] : '') as Id]!;
    expect(card(elementInfo(s.model, c.id)!)).toMatchObject({ head: `${c.mark} ${c.name}` });
  });

  it(`${P}: kresba jde za stránkou panelu – Vnitřek bez dvířek, Čela a Vzhled s čely a přihrádkou, Sokl bez ní`, () => {
    const { s, id, c } = mock();
    pickSpaces(s, id, []);
    openMenuPage(s, c(), null, 'pridat');
    expect(menuStage(c())).toBe('rozmery');
    const stage = (page: string) => (openMenuPage(s, c(), page, 'pridat'), menuStage(c()));
    expect(['vnitrek', 'cela', 'vzhled', 'sokl'].map(stage)).toEqual(['vnitrek', 'cela', 'vzhled', 'sokl']);
    expect((['vnitrek', 'cela', 'vzhled', 'sokl'] as const).map(perSpace)).toEqual([true, true, true, false]);
    openMenuPage(s, c(), null, 'pridat');
    pickSpaces(s, id, [[0]]);
    expect(menuStage(c())).toBe('vnitrek');
    pickSpaces(s, id, []);
  });
});

describe('nožky v kresbě editoru', () => {
  it('navrh-nozky 3.3, 3.7: řez má přední a zadní nožku, půdorys čárkovaně lištu a kroužek každé nožky', () => {
    const { c, run, s } = mock();
    run('cabinet.setCorpus', { plinth: 100, plinthStyle: 'legs' });
    const boxes = legBoxes(s.model, c());
    const legs = sectionShapes(withCut(c(), 0), [], boxes).filter(
      (r) => r.z0 === 0 && r.z1 === 100 && r.light,
    );
    expect(legs.map((r) => r.x1 - r.x0)).toEqual([40, 40]);
    const under = planShapes(c(), 0, [], boxes).filter((r) => r.dash);
    expect(under.filter((r) => r.poly)).toHaveLength(5);
    expect(under.filter((r) => !r.poly).map((r) => [r.x0, r.x1])).toEqual([[0, 1000]]);
  });
});

interface Pt {
  readonly x: number;
  readonly y: number;
}
