// Dočasné kóty u každého kusu nábytku (pokyn uživatele 2026-12-22 „chci je všude“; standard-rucni-kresleni 2.6,
// základy 20 a 25; akceptační list docs/STAV-interier.md, Dočasné kóty nábytku).
import { describe, expect, it } from 'vitest';
import { CABINET_TEMPLATES } from '../cabinet/templates.ts';
import { vec } from '../geometry/index.ts';
import { TEMPLATES } from '../item/templates/index.ts';
import { CROSS_RULES, ELEMENT_KINDS } from '../rules/cross-rules.ts';
import { COFFEE_TABLE } from '../samples/item-template-defs.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { furnitureGaps } from './obstacles.ts';
import { dimPiece, pieceOfSelection } from './piece.ts';
import type { PieceSide } from '../temp-dims/types.ts';

const T = 'standard-rucni-kresleni 2.6 / dočasné kóty nábytku';
const BOX = { width: 600, height: 870, depth: 600, plinth: 100 };

const gaps = (f: Fixture, id: string) => {
  const p = dimPiece(f.model, id);
  if (!p) throw new Error(`${id} není nábytek`);
  return Object.fromEntries(furnitureGaps(f.model, p).map((g) => [g.side, g]));
};
const values = (f: Fixture, id: string) =>
  Object.fromEntries(Object.entries(gaps(f, id)).map(([k, g]) => [k, Math.round(g.value * 10) / 10]));
const set = (f: Fixture, elementId: string, side: PieceSide, value: number) =>
  f.editor.execute('furniture.setDistance', { elementId, side, value });

function big(w = 12000, h = 12000) {
  const f = fixture();
  const walls = room(f, w, h);
  const item = (template: string, x: number, y: number, extra = {}) =>
    f.run('item.place', { template, storeyId: f.storeyId, point: vec(x, y), ...extra })[0] as string;
  const cabinet = (x: number, y: number, extra = {}) =>
    f.run('cabinet.create', { storeyId: f.storeyId, point: vec(x, y), ...BOX, ...extra })[0] as string;
  const table = (x: number, y: number) =>
    f.run('cabinet.createTable', {
      storeyId: f.storeyId,
      point: vec(x, y),
      ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
    })[0] as string;
  return { f, walls, item, cabinet, table };
}

type Scene = ReturnType<typeof big>;
const PIECES: [string, (s: Scene) => string][] = [
  ...Object.values(TEMPLATES)
    .filter((t) => !t.front)
    .map((t): [string, (s: Scene) => string] => [
      `předmět ${t.id}`,
      (s) => s.item(t.id, 6000, 6000, { rotation: 30, mount: { kind: 'free' } }),
    ]),
  ...CABINET_TEMPLATES.map((t): [string, (s: Scene) => string] => [
    `skříň ${t.key}`,
    (s) => {
      const id = s.cabinet(6000, 6000, { angle: 30 });
      s.f.run('cabinet.fromTemplate', { cabinetId: id, template: t.key });
      return id;
    },
  ]),
  [
    'vlastní šablona',
    (s) => {
      const [template] = s.f.run('itemTemplate.create', { definition: COFFEE_TABLE });
      return s.item(template as string, 6000, 6000, { rotation: 30 });
    },
  ],
  ['stůl na míru', (s) => s.table(6000, 6000)],
  [
    'pracovní deska',
    (s) =>
      s.f.run('worktop.create', { cabinetIds: [s.cabinet(6000, 6000), s.cabinet(6600, 6000)] })[0] as string,
  ],
  [
    'nábytková sestava',
    (s) =>
      Object.keys(
        (s.f.run('assembly.create', {
          memberIds: [s.cabinet(6000, 6000), s.cabinet(6600, 6000)],
          name: 'Linka',
        }),
        s.f.model.furnitureAssemblies),
      )[0] as string,
  ],
];

describe(`${T} 1: každý druh`, () => {
  it.each(PIECES)('%s ukáže čtyři odstupy a přepis čísla ho posune, jeden krok Zpět', (_name, place) => {
    const s = big();
    const id = place(s);
    const before = values(s.f, id);
    expect(Object.keys(before).sort()).toEqual(['back', 'front', 'left', 'right']);
    for (const side of ['left', 'back'] as const) {
      expect(set(s.f, id, side, 500)).toMatchObject({ ok: true });
      expect(values(s.f, id)[side]).toBeCloseTo(500, 0);
    }
    s.f.editor.undo();
    s.f.editor.undo();
    expect(values(s.f, id)).toEqual(before);
  });

  it('nový druh nábytku v registru musí mít obrys pro dočasné kóty', () => {
    const kinds = ELEMENT_KINDS.filter(
      (k) => CROSS_RULES[k].category === 'furniture' && CROSS_RULES[k].selectionKey,
    );
    const s = big();
    const cab = s.cabinet(6000, 6000);
    s.f.run('worktop.create', { cabinetIds: [cab] });
    s.item('chair', 3000, 3000);
    const first = (part: string) =>
      Object.keys((s.f.model as unknown as Record<string, object>)[part] ?? {})[0];
    for (const k of kinds) expect(dimPiece(s.f.model, first(CROSS_RULES[k].part) ?? ''), k).not.toBeNull();
  });
});

describe(`${T} 2: k čemu se měří`, () => {
  it('nejbližší líc stěny nebo sousední nábytek, i když kryje jen část strany', () => {
    const { f, walls, cabinet } = big(6000, 4000);
    const a = cabinet(1000, 1000);
    const b = cabinet(2500, 1500);
    expect(values(f, a)).toEqual({ left: 1000, right: 900, front: 1000, back: 2400 });
    const g = gaps(f, a);
    expect(g.left?.other).toEqual({ kind: 'wall', id: walls[0] });
    expect(g.right?.other).toEqual({ kind: 'furniture', id: b });
    // Kótovací čára leží ve společné šířce obou kusů (y 1500–1600).
    expect(g.right?.from.y).toBeGreaterThan(1500);
    expect(g.right?.from.y).toBeLessThan(1600);
  });

  it('natočený kus měří ve svých osách, ne v X / Y', () => {
    const { f } = big(6000, 6000);
    const id = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(3000, 3000),
      angle: 90,
      ...BOX,
    })[0]!;
    // Natočení 90°: čelo míří doprava (+x), pravý bok nahoru.
    expect(values(f, id)).toEqual({ front: 3000, back: 2400, right: 2400, left: 3000 });
    const c = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(1000, 1000),
      angle: 45,
      ...BOX,
    })[0]!;
    const g = gaps(f, c).left!;
    expect(Math.abs(g.dir.x)).toBeCloseTo(Math.SQRT1_2, 6);
  });

  it('dveře ve stěně měření nemění (křídlo se nebere) a kus v jiné výšce není soused', () => {
    const { f, walls, cabinet } = big(6000, 4000);
    const a = cabinet(1000, 1000);
    const before = values(f, a);
    f.run('opening.create', { wallId: walls[0], offset: 900, width: 900 });
    cabinet(2000, 1000, { height: 700, depth: 350, plinth: 0, elevation: 1500 });
    expect(values(f, a)).toEqual(before);
  });

  it('kus u stěny a bok po boku: kóta 0 se nekreslí a neměří se skrz stěnu', () => {
    const { f, cabinet } = big(6000, 4000);
    const a = cabinet(0, 3400);
    const b = cabinet(600, 3400);
    expect(Object.keys(values(f, a))).toEqual(['front']);
    expect(Object.keys(values(f, b)).sort()).toEqual(['front', 'right']);
  });

  it('židle zasunutá pod stolem měří dál ke stěně, ne k druhé straně stolu', () => {
    const { f, table, item } = big(6000, 6000);
    table(2000, 2000);
    const ch = item('chair', 2800, 1700, { rotation: 180 });
    expect(gaps(f, ch).front?.other.kind).toBe('wall');
  });
});

describe(`${T} 3: přepis čísla`, () => {
  it('základ 25: posune se vybraný kus, soused stojí; 0 = přirazit ke stěně', () => {
    const { f, item } = big(6000, 4000);
    const sofa = item('sofa', 3000, 3500);
    const table = item('coffeeTable', 3000, 1500);
    const still = f.model.items[sofa];
    expect(set(f, table, 'back', 400).ok).toBe(true);
    expect(values(f, table).back).toBe(400);
    expect(f.model.items[sofa]).toBe(still);
    expect(set(f, sofa, 'back', 0).ok).toBe(true);
    expect(f.model.items[sofa]?.point.y).toBeCloseTo(4000, 6);
    expect(values(f, sofa).back).toBeUndefined();
  });

  it('sestava se posune celá i s pracovní deskou, jeden její kus jen sám', () => {
    const { f, cabinet } = big(6000, 4000);
    const [a, b] = [cabinet(1000, 1000), cabinet(1600, 1000)];
    f.run('worktop.create', { cabinetIds: [a, b] });
    f.run('assembly.create', { memberIds: [a, b], name: 'Linka' });
    const asm = Object.keys(f.model.furnitureAssemblies)[0]!;
    expect(pieceOfSelection(f.model, [a, b])).toBe(asm);
    expect(pieceOfSelection(f.model, [a])).toBe(a);
    expect(set(f, asm, 'left', 300).ok).toBe(true);
    expect([a, b].map((id) => f.model.cabinets[id]?.position.x)).toEqual([300, 900]);
    // Deska přesahuje čela o 20 mm – celek se měří od ní.
    expect(values(f, asm).front).toBe(980);
    expect(set(f, b, 'right', 1000).ok).toBe(true);
    expect([a, b].map((id) => Math.round(f.model.cabinets[id]?.position.x ?? 0))).toEqual([300, 4400]);
  });

  it('víc kusů, které nejsou sestava, žádnou kótu nemá', () => {
    const { f, cabinet, item } = big(6000, 4000);
    expect(pieceOfSelection(f.model, [cabinet(1000, 1000), item('chair', 3000, 3000)])).toBeNull();
    expect(pieceOfSelection(f.model, [])).toBeNull();
  });

  it('kus na stole měří k hranám desky, posun ho na ní nechá a přes hranu nejde', () => {
    const { f, table, item } = big(6000, 6000);
    const t = table(2000, 2000);
    const pr = item('printer', 2800, 2600, { mount: { kind: 'face' } });
    const v = values(f, pr);
    expect(Object.values(gaps(f, pr)).every((g) => g.other.kind === 'host' && g.other.id === t)).toBe(true);
    expect(set(f, pr, 'left', 100).ok).toBe(true);
    expect(values(f, pr).left).toBe(100);
    expect(f.model.items[pr]?.mount?.kind).toBe('face');
    const wide = set(f, pr, 'left', (v.left ?? 0) + (v.right ?? 0) + 50);
    expect(wide).toMatchObject({ ok: false });
    expect(values(f, pr).left).toBe(100);
  });

  it.each(['sink', 'hob', 'grommet', 'powerBlock', 'deskDrawer', 'cableTray', 'microwave'])(
    '%s na desce stolu měří k jejím hranám a zůstane na ní',
    (template) => {
      const { f, table, item } = big(6000, 6000);
      const t = table(2000, 2000);
      const id = item(template, 2800, 2650, { mount: { kind: 'face' } });
      const g = gaps(f, id);
      expect(Object.keys(g).sort()).toEqual(['back', 'front', 'left', 'right']);
      expect(Object.values(g).every((x) => x.other.id === t)).toBe(true);
      expect(set(f, id, 'left', 90)).toMatchObject({ ok: true });
      expect(values(f, id).left).toBe(90);
      expect(f.model.items[id]?.mount?.kind).toBe('face');
    },
  );

  it('spotřebič v přihrádce vysvětlí, proč ho posunout nejde', () => {
    const { f, cabinet, item } = big(6000, 6000);
    const c = cabinet(2000, 2000, { height: 2100, plinth: 100 });
    const oven = item('oven', 2300, 2500, { mount: { kind: 'slot', cabinetId: c } });
    if (f.model.items[oven]?.mount?.kind !== 'slot') throw new Error('trouba není v přihrádce');
    const r = set(f, oven, 'left', 100);
    expect(r).toMatchObject({ ok: false });
    expect(!r.ok && r.error.message).toContain('přihrádka');
  });
});
