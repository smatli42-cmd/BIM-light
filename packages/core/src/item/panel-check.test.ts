// Kontrola, výpis a kresba čalouněných panelů (docs/STAV-nabytek-atyp.md, akceptační list „Čalouněný panel“ 3, 5, 7).
import { describe, expect, it } from 'vitest';
import { cabinetFittings } from '../cabinet/handles.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { itemSolids3d } from '../solids-3d/item-solids.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { panelRows, allPanels, supportRows } from '../furniture/panel-rows.ts';
import { drawItemPlan, itemFacts } from './draw-view.ts';
import { panelClashes } from './panel-clash.ts';

const N = 'STAV-nabytek-atyp / panel';

const cabinet = (f: Fixture, x: number, more: object = {}) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x, y: 0 },
    ...{ width: 800, height: 900, depth: 500, plinth: 0, doors: 2 },
    ...more,
  })[0]!;
const boards = (f: Fixture, id: string) => f.model.cabinets[id]!.boards;
const named = (f: Fixture, id: string, name: string) => boards(f, id).find((b) => b.name === name)!;
const doors = (f: Fixture, id: string) =>
  boards(f, id)
    .filter((b) => b.role === 'door')
    .sort((a, b) => a.x - b.x);
const panel = (f: Fixture, cab: string, board: string, mount: object, params: object = {}) =>
  f.run('item.place', {
    template: 'cushionPanel',
    mount: { kind: 'face', host: { board: [cab, board] }, ...mount },
    params,
  })[0]!;
const messages = (f: Fixture) => panelClashes(f.model).map((x) => x.message);

/** Skříň bez úchytek, ať je vidět jen nález dvířek. */
function plain(f: Fixture, x = 0) {
  const cab = cabinet(f, x);
  f.run('cabinet.setSpace', { cabinetId: cab, path: [], front: 'doors', handle: null });
  return cab;
}

describe(`${N} 3: kontrola hlásí jen skutečný problém`, () => {
  it(`${N} 3: panel uvnitř dvířek a na boku je bez nálezu`, () => {
    const f = fixture();
    const cab = plain(f);
    panel(f, cab, doors(f, cab)[0]!.id, {}, { width: 300 });
    panel(f, cab, named(f, cab, 'bok pravý').id, {});
    expect(messages(f)).toEqual([]);
  });

  it(`${N} 3: přesah přes spáru na druhá dvířka brání jejich otevření`, () => {
    const f = fixture();
    const cab = plain(f);
    const [a, b] = doors(f, cab);
    panel(f, cab, a!.id, { edges: { right: -100 } }, { width: 300 });
    const all = messages(f);
    expect(all).toHaveLength(1);
    expect(all[0]).toContain(`brání otevření dílce ${b!.name}`);
  });

  it(`${N} 3: přesah na dvířka vedlejší stejné skříně – dílce mají v obou skříních stejná čísla`, () => {
    const f = fixture();
    const [a, b] = [plain(f), plain(f, 800)];
    const [mine, other] = [doors(f, a)[1]!, doors(f, b)[0]!];
    expect(boards(f, b).some((x) => x.id === mine.id)).toBe(true);
    panel(f, a, mine.id, { edges: { right: -100 } }, { width: 300 });
    const all = messages(f).join();
    expect(all).toContain(`brání otevření dílce ${other.name} skříně ${f.model.cabinets[b]!.mark}`);
    // Náraz do stejnojmenného dílce vedlejší skříně se nevynechá.
    const g = fixture();
    const c = plain(g);
    const d = cabinet(g, 800, { depth: 700, doors: 0 });
    const side = named(g, c, 'bok pravý').id;
    expect(named(g, d, 'bok pravý').id).toBe(side);
    panel(g, c, side, {});
    expect(messages(g).join()).toContain('naráží do dílce bok levý');
  });

  it(`${N} 3: náraz do úchytky na týchž dvířkách`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    f.run('cabinet.setSpace', {
      cabinetId: cab,
      path: [],
      front: 'doors',
      handle: { template: 'handleBar' },
    });
    const [a] = doors(f, cab);
    panel(f, cab, a!.id, {}, { width: 390, height: 880 });
    expect(messages(f).join()).toContain(`naráží do úchytky na dílci ${a!.name}`);
  });

  it(`${N} 3: panel přes boky dvou skříní vedle sebe nález není, náraz do vyšší skříně ano`, () => {
    const f = fixture();
    const a = cabinet(f, 0, { doors: 0 });
    cabinet(f, 800, { doors: 0 });
    const id = panel(f, a, named(f, a, 'strop').id, { edges: { right: -700 } }, { width: 1400 });
    expect(messages(f)).toEqual([]);
    cabinet(f, 1600, { doors: 0, height: 2000 });
    f.run('item.update', { itemId: id, params: { width: 1800 } });
    expect(messages(f).join()).toMatch(/naráží do dílce bok levý skříně A/);
  });

  it(`${N} 3: dva panely přes sebe a panel do stěny`, () => {
    const f = fixture();
    const cab = plain(f);
    const side = named(f, cab, 'bok pravý').id;
    panel(f, cab, side, {});
    panel(f, cab, side, { edges: { bottom: 100 } });
    expect(messages(f).join()).toContain('se překrývá s');
    const g = fixture();
    const c = plain(g);
    panel(g, c, named(g, c, 'bok pravý').id, {});
    g.line({ x: 840, y: -500 }, { x: 840, y: 1500 });
    expect(messages(g).join()).toMatch(/zasahuje do stěny/);
  });

  it(`${N} 5: panel mezi skříněmi, který už nesedí, hlásí cabinet.check i model.check`, () => {
    const f = fixture();
    const [a, b] = [plain(f), plain(f, 1500)];
    const id = f.run('item.place', {
      template: 'cushionPanel',
      mount: { kind: 'between', cabinets: [a, b] },
    })[0];
    expect(messages(f)).toEqual([]);
    f.run('selection.move', { cabinetIds: [b], vector: { x: 9000, y: 0, z: 0 } });
    expect(panelClashes(f.model)).toMatchObject([{ kind: 'panelClash', itemId: id, depth: 0 }]);
  });
});

describe(`${N} 7: výpis a kresba`, () => {
  it(`${N} 7: stejné panely jsou jeden řádek – kusy, rozměr, potah, pěna, deska – i když leží různě`, () => {
    const f = fixture();
    const cab = plain(f);
    panel(f, cab, named(f, cab, 'bok pravý').id, {});
    panel(f, cab, named(f, cab, 'bok levý').id, { angle: 30 });
    panel(f, cab, named(f, cab, 'strop').id, {});
    panel(f, cab, named(f, cab, 'strop').id, { side: 'bottom' }, { width: 300 });
    const rows = panelRows(f.model, allPanels(f.model));
    expect(rows.map((r) => [r.count, r.length, r.width, r.thickness])).toEqual([
      [3, 400, 400, 60],
      [1, 300, 400, 60],
    ]);
    expect(rows[0]!.about).toBe('hladké, rohy R 20, podklad 400 × 400 × 18, pěna 42');
    const one = 0.4 * 0.4 - (4 - Math.PI) * 0.02 ** 2 + (4 * 0.36 + 2 * Math.PI * 0.02) * 0.06;
    expect(rows[0]!.area).toBeCloseTo(3 * one, 4);
    expect(
      cabinetFittings(f.model.cabinets[cab]!, f.model).filter((r) => r.kind === 'upholstery'),
    ).toHaveLength(2);

    const [sid] = f.run('schedule.create', {
      source: 'furniture',
      name: 'Nábytek',
      fields: ['name', 'size', 'upholstery', 'cover', 'count'],
    });
    const t = computeSchedule(f.model, f.model.schedules[sid!]!);
    const row = t.rows.find((r) => JSON.stringify(r).includes('400 × 400 × 60'));
    expect(JSON.stringify(row)).toContain('podklad 400 × 400 × 18');
    expect(t.rows.filter((r) => JSON.stringify(r).includes('400 × 400 × 60'))).toHaveLength(1);
  });

  it(`${N} 7: přepsané označení jednoho panelu platí pro všechny stejné a číslování ho nechá`, () => {
    const f = fixture();
    const cab = plain(f);
    const ids = ['bok pravý', 'bok levý', 'strop'].map((n) => panel(f, cab, named(f, cab, n).id, {}));
    f.run('furniture.setMark', { elementId: ids[1], mark: 'P7' });
    f.run('furniture.renumberMarks', {});
    expect(ids.map((id) => f.model.items[id]!.mark)).toEqual(['P7', 'P7', 'P7']);
  });

  it(`${N} 5: panel mezi skříněmi má ve výpisu první skříně dvě podpěry`, () => {
    const f = fixture();
    const [a, b] = [plain(f), plain(f, 1500)];
    f.run('item.place', {
      ...{ template: 'cushionPanel', params: { height: 450 } },
      mount: { kind: 'between', cabinets: [a, b] },
    });
    expect(supportRows(f.model, allPanels(f.model))).toMatchObject([{ length: 450, count: 2 }]);
    const names = (id: string) =>
      cabinetFittings(f.model.cabinets[id]!, f.model)
        .map((r) => r.name)
        .join();
    expect(names(a)).toContain('Podpěra panelu');
    expect(names(b)).not.toContain('Podpěra panelu');
  });

  it(`${N} 7: půdorys – panel na boku má viditelný obrys 400 × 60, panel pod stropem skříně čárkovaný`, () => {
    const f = fixture();
    const cab = plain(f);
    const roles = (id: string) => {
      const it = f.model.items[id]!;
      const view = f.model.views[f.viewId]!;
      const gx = resolveGraphics(f.model.display, view, itemFacts(f.model, it));
      return [...new Set(drawItemPlan(f.model, it, gx, view).map((p) => p.source?.role))];
    };
    const side = named(f, cab, 'bok pravý').id;
    expect(roles(panel(f, cab, side, {}))).toContain('předmět outline');
    expect(roles(panel(f, cab, side, { side: 'left' }))).toEqual(['předmět hidden']);
  });

  it(`${N} 7: pohled zprava ukáže panel 400 × 400 na boku, řez přes něj má řezanou desku, pěnu a potah`, () => {
    const f = fixture();
    const cab = plain(f);
    const id = panel(f, cab, named(f, cab, 'bok pravý').id, {});
    const drawn = (start: object, end: object, direction: string, kind: string) => {
      const styleId = f.style('Projekt');
      const [sid] = f.run('section.create', { start, end, direction, kind, styleId });
      return drawSection(f.model, sid!).primitives.filter((p) => p.source.elementId === id);
    };
    const front = drawn({ x: 1500, y: 1000 }, { x: 1500, y: -1000 }, 'right', 'elevation');
    const pts = front.flatMap((p) => (p.kind === 'line' ? p.points : []));
    const size = (k: 'x' | 'y') => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
    expect(size('x')).toBeCloseTo(400, 0);
    expect(size('y')).toBeCloseTo(400, 0);
    const cut = drawn({ x: 500, y: 250 }, { x: 1500, y: 250 }, 'left', 'section');
    // Obrys řezu má panel společný s bokem, na kterém leží; uvnitř dělí desku, pěnu a potah hranice vrstev.
    expect(cut.filter((p) => p.source.role === 'hranice vrstvy').length).toBeGreaterThanOrEqual(2);
  });

  it(`${N} 7: ve 3D s otevřenými dvířky jede panel s nimi`, () => {
    const f = fixture();
    const cab = plain(f);
    const id = panel(f, cab, doors(f, cab)[0]!.id, {}, { width: 300 });
    const it = f.model.items[id]!;
    const far = (open: boolean) =>
      Math.min(
        ...itemSolids3d(f.model, it, open).flatMap((s) => (s.mesh ?? []).filter((_, i) => i % 3 === 1)),
      );
    expect(far(true)).toBeLessThan(far(false) - 200);
  });
});
