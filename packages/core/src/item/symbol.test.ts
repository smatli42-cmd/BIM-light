// Vlastní půdorysná značka typu předmětu (STAV-predmety P2, akceptační list 2, 3, 6; Rozhodl Code 8).
import { typeTemplate } from './template-for.ts';
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { itemSymbol } from '../queries/items.ts';
import type { Model } from '../model/types.ts';
import type { Detail } from '../style/types.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { symbolUnderlay, typeSymbol } from './symbol.ts';
import { fullParams } from './templates/index.ts';

const N = 'STAV-predmety P2';
const withDetail = (m: Model, viewId: string, detail: Detail): Model => {
  const v = m.views[viewId]!;
  return { ...m, views: { ...m.views, [viewId]: { ...v, local: { ...v.local, detail } } } };
};
const own = (m: Model, viewId: string, id: string) =>
  drawView(m, viewId).primitives.filter((p) => p.source.elementId === id);

function chair() {
  const f = fixture();
  const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: { x: 0, y: 0 } });
  const typeId = f.model.items[id!]!.typeId;
  return { f, id: id!, typeId };
}

const SQUARE = [
  { x: 0, y: 0 },
  { x: 450, y: 0 },
  { x: 450, y: 520 },
  { x: 0, y: 520 },
];
const SHAPES = [
  { kind: 'line', points: SQUARE, closed: true, role: 'outline' },
  { kind: 'arc', center: { x: 225, y: 260 }, r: 100, from: 0, to: 180, role: 'inner' },
  { kind: 'fill', points: SQUARE.slice(0, 3) },
];

describe(`${N} 2: itemType.setSymbol`, () => {
  it(`${N} 2: vlastní značka nahradí generovanou jen v dané podrobnosti; čára, oblouk i výplň`, () => {
    const { f, id, typeId } = chair();
    const before = own(withDetail(f.model, f.viewId, 'coarse'), f.viewId, id).length;
    f.run('itemType.setSymbol', { typeId, detail: 'medium', shapes: SHAPES });
    const medium = own(withDetail(f.model, f.viewId, 'medium'), f.viewId, id);
    expect(medium.map((p) => p.kind)).toEqual(['fill', 'line', 'line']);
    // Oblouk je lomená čára po obvodu půlkruhu.
    const arc = medium[2]!;
    expect(arc.kind === 'line' && arc.points.length).toBeGreaterThan(8);
    expect(own(withDetail(f.model, f.viewId, 'coarse'), f.viewId, id)).toHaveLength(before);
  });

  it(`${N} 2: jeden krok Zpět vrátí generovanou značku; resetSymbol ji obnoví`, () => {
    const { f, typeId } = chair();
    f.run('itemType.setSymbol', { typeId, detail: 'fine', shapes: SHAPES });
    f.editor.undo();
    expect(f.model.itemTypes[typeId]!.planSymbols).toBeUndefined();
    f.run('itemType.setSymbol', { typeId, detail: 'fine', shapes: SHAPES });
    f.run('itemType.setSymbol', { typeId, detail: 'coarse', shapes: SHAPES });
    f.run('itemType.resetSymbol', { typeId, detail: 'fine' });
    expect(Object.keys(f.model.itemTypes[typeId]!.planSymbols ?? {})).toEqual(['coarse']);
    f.run('itemType.resetSymbol', { typeId });
    expect(f.model.itemTypes[typeId]!.planSymbols).toBeUndefined();
  });

  it(`${N} 2: neplatný tvar příkaz česky odmítne`, () => {
    const { f, typeId } = chair();
    const bad = (shapes: unknown[]) => () => f.run('itemType.setSymbol', { typeId, detail: 'fine', shapes });
    expect(bad([{ kind: 'fill', points: SQUARE.slice(0, 2) }])).toThrow(/aspoň 3 body/);
    expect(bad([{ kind: 'arc', center: { x: 0, y: 0 }, r: 0, from: 0, to: 90, role: 'inner' }])).toThrow(
      /kladný poloměr/,
    );
    expect(bad([{ kind: 'arc', center: { x: 0, y: 0 }, r: 50, from: 0, to: 1e12, role: 'inner' }])).toThrow(
      /nejvýš 360°/,
    );
    expect(bad([{ kind: 'line', points: SQUARE, closed: true, role: 'tlustá' }])).toThrow(/shapes\[0\]/);
  });
});

describe(`${N} 4: editor přebírá generovanou značku`, () => {
  it(`${N} 4: značka z item.symbol jde beze změny uložit (čáry mají kind: line) a přidat k ní tvar`, () => {
    const { f, typeId } = chair();
    const now = itemSymbol.run(f.model, { typeId, detail: 'fine' }) as { shapes: unknown[] };
    expect(now.shapes.every((x) => (x as { kind?: string }).kind)).toBe(true);
    f.run('itemType.setSymbol', { typeId, detail: 'fine', shapes: [...now.shapes, SHAPES[2]] });
    expect(f.model.itemTypes[typeId]!.planSymbols?.fine?.shapes).toHaveLength(now.shapes.length + 1);
  });
});

describe(`${N} 3: natažení na rozměr kusu`, () => {
  it(`${N} 3: značka nakreslená pro 450 × 520 se na kusu 900 × 520 natáhne dvojnásobně po šířce`, () => {
    const { f, id, typeId } = chair();
    f.run('itemType.setSymbol', { typeId, detail: 'medium', shapes: [SHAPES[0]] });
    f.run('item.update', { itemId: id, params: { width: 700 } });
    const [line] = own(withDetail(f.model, f.viewId, 'medium'), f.viewId, id);
    const xs = line!.kind === 'line' ? line!.points.map((p) => p.x) : [];
    expect(Math.round(Math.max(...xs) - Math.min(...xs))).toBe(700);
  });

  it(`${N} 3: zrcadlený kus kreslí vlastní značku zrcadlově`, () => {
    const { f, id, typeId } = chair();
    const tri = [
      {
        kind: 'line',
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
        closed: false,
        role: 'inner',
      },
    ];
    f.run('itemType.setSymbol', { typeId, detail: 'medium', shapes: tri });
    const xs = () => {
      const [l] = own(withDetail(f.model, f.viewId, 'medium'), f.viewId, id);
      return l!.kind === 'line' ? l!.points.map((p) => Math.round(p.x)) : [];
    };
    expect(xs()).toEqual([-225, -125]);
    f.run('item.update', { itemId: id, mirrored: true });
    expect(xs()).toEqual([225, 125]);
  });
});

describe(`${N} 6: dotaz item.symbol`, () => {
  it(`${N} 6: generovaná značka, po úpravě vlastní s velikostí, ve které byla nakreslená`, () => {
    const { f, typeId } = chair();
    const q = (m: Model) =>
      itemSymbol.run(m, { typeId, detail: 'medium' }) as { custom: boolean; width: number };
    expect(q(f.model)).toMatchObject({ custom: false, width: 450 });
    f.run('itemType.setSymbol', { typeId, detail: 'medium', shapes: SHAPES, width: 600, depth: 600 });
    expect(q(f.model)).toMatchObject({ custom: true, width: 600 });
  });
});

describe(`${N} 2: kontrola rozdílu – poškozená značka ze souboru`, () => {
  it(`${N} 2: značka s nulovou šířkou ohlásí celistvost a kus se kreslí generovanou značkou`, () => {
    const { f, id, typeId } = chair();
    const t = f.model.itemTypes[typeId]!;
    const broken: Model = {
      ...f.model,
      itemTypes: { [typeId]: { ...t, planSymbols: { medium: { width: 0, depth: 520, shapes: [] } } } },
    };
    expect(JSON.stringify(checkIntegrity(broken, { errorsOnly: true }))).toContain('planSymbols.medium');
    const n = own(withDetail(broken, f.viewId, 'medium'), f.viewId, id).length;
    expect(n).toBe(own(withDetail(f.model, f.viewId, 'medium'), f.viewId, id).length);
  });

  it(`${N} 6: dotaz item.symbol s neznámým typem česky odmítne`, () => {
    const { f } = chair();
    expect(() => itemSymbol.run(f.model, { typeId: 'nic', detail: 'fine' })).toThrow(/neexistuje/);
  });

  it(`${N} 2: kontrola rozdílu – tvar bez bodů ze souboru je poškozená značka`, () => {
    const { f, id, typeId } = chair();
    const t = f.model.itemTypes[typeId]!;
    const sym = { width: 450, depth: 520, shapes: [{ kind: 'line', closed: false, role: 'inner' }] };
    const broken = {
      ...f.model,
      itemTypes: { [typeId]: { ...t, planSymbols: { fine: sym } } },
    } as unknown as Model;
    expect(JSON.stringify(checkIntegrity(broken, { errorsOnly: true }))).toContain('planSymbols.fine');
    expect(own(withDetail(broken, f.viewId, 'fine'), f.viewId, id).length).toBeGreaterThan(0);
  });
});

describe(`${N} 5: rohová pohovka zrcadlením`, () => {
  it(`${N} 5: lehátko vlevo; zrcadlený kus má lehátko vpravo (obrys L na druhé straně)`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'cornerSofa', storeyId: f.storeyId, point: { x: 0, y: 0 } });
    // Nejhlubší bod obrysu (konec lehátka, y = −1800) leží vlevo, po zrcadlení vpravo.
    const deepX = () => {
      const [l] = own(withDetail(f.model, f.viewId, 'coarse'), f.viewId, id!);
      const pts = l!.kind === 'line' ? l!.points : [];
      const deep = pts.filter((p) => Math.round(p.y) === -1800).map((p) => p.x);
      return Math.sign(deep.reduce((a, b) => a + b, 0));
    };
    expect(deepX()).toBe(-1);
    f.run('item.update', { itemId: id, mirrored: true });
    expect(deepX()).toBe(1);
  });
});

describe('STAV-predmety P3 1: podklad editoru = průmět 3D geometrie typu', () => {
  it('STAV-predmety P3 1: obdélník každého tělesa šablony, natažený na rozměr značky', () => {
    const f = fixture();
    f.run('item.place', { template: 'table', storeyId: f.storeyId, point: { x: 0, y: 0 } });
    const t = Object.values(f.model.itemTypes)[0]!;
    const own = typeSymbol(t, 'medium');
    const boxes = typeTemplate({}, t).build(fullParams(typeTemplate({}, t), t.params)).boxes;
    const rings = symbolUnderlay(t, own.width, own.depth);
    expect(rings).toHaveLength(boxes.length);
    // Víc než jen obrys: deska i nohy.
    expect(rings.length).toBeGreaterThan(1);
    const half = symbolUnderlay(t, own.width / 2, own.depth);
    expect(Math.max(...half.flat().map((p) => p.x))).toBeCloseTo(own.width / 2);
  });
});
