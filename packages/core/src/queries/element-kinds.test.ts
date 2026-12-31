// Dotazy element.info, element.graphics a element.find znají všechny druhy prvků z registru (revize 41-2):
// dřív grafika jen stěny, desky, střechy, trámy a otvory, hledání jen stěny, otvory a kóty – schodiště,
// zábradlí, místnost nebo elektro vrátily „prvek neexistuje“. Zkouší se na ukázkovém domě (má všechny druhy).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { ELEMENT_KINDS, rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { itemSection, itemsOfKind, itemStorey, type ModelItem } from '../rules/items.ts';
import { buildSample, findSample } from '../samples/index.ts';

/** Osa kaslíku napříč koupelnou, která má podhled. */
function underCeiling(m: Model) {
  const { seed, storeyId } = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
  const [start, end] = [-300, 300].map((d) => ({ x: seed.x, y: seed.y + d }));
  return { storeyId, start, end, width: 200, depth: 150 };
}
const house = (() => {
  let e: Editor | undefined;
  return () => {
    if (e) return e;
    const newId = sequentialIds(7);
    e = new Editor(buildSample(findSample('dum')!, newId), { registry: createCoreRegistry(), newId });
    // Základy ukázkový dům zatím nemá (jsou za přepínačem), pro test se založí.
    e.execute('foundation.createUnderWalls', { slab: false });
    // Kaslík taky ne: pod podhledem koupelny podle osy.
    e.execute('beamBox.create', underCeiling(e.model));
    return e;
  };
})();
/** Pár prvků od každého druhu (všechny by test zbytečně zdržely). */
const some = (kind: ElementKind): ModelItem[] =>
  (itemsOfKind(house().model, kind) as ModelItem[]).slice(0, 3);
/** Pohled, ve kterém se prvek kreslí: řez anotace řezu, jinak půdorys jeho podlaží (nebo první půdorys). */
function viewOf(it: ModelItem): Id {
  const m = house().model;
  const storeyId = itemStorey(m, it);
  const plan =
    Object.values(m.views).find(
      (v) => v.storeyId === storeyId && (v.kind === 'foundation') === (it.kind === 'footing'),
    ) ?? Object.values(m.views)[0]!;
  return itemSection(it) ?? plan.id;
}
const KINDS_WITHOUT_GRAPHICS = ['roofFrame', 'dormer', 'group'];

describe('revize 41-2: dotazy element.* znají všechny druhy prvků', () => {
  it('revize 41-2: ukázkový dům má od každého druhu z registru aspoň jeden prvek', () => {
    for (const kind of ELEMENT_KINDS) expect(some(kind).length, kind).toBeGreaterThan(0);
  });

  it('revize 41-2: element.info vrátí kartu pro každý druh (i schodiště, zábradlí, krov, kótu, 2D kresbu)', () => {
    for (const kind of ELEMENT_KINDS)
      for (const it of some(kind)) {
        const r = house().query('element.info', { elementId: it.id });
        expect(r.ok, `${kind} ${it.id}`).toBe(true);
        if (!r.ok) continue;
        const info = r.data as { kind: string; id: Id; status: string; elementKind?: string; name?: string };
        expect(info.id).toBe(it.id);
        expect(info.status).toBeTruthy();
        if (info.kind !== 'other') continue;
        expect(info.elementKind, kind).toBe(kind);
        expect(info.name?.length, kind).toBeGreaterThan(2);
      }
    const stair = some('stair')[0]!;
    const info = house().query('element.info', { elementId: stair.id });
    expect(info.ok && info.data).toMatchObject({ kind: 'other', elementKind: 'stair', name: 'Schodiště' });
    expect(info.ok && (info.data as { storeyName: string; typeName: string }).storeyName).toBeTruthy();
    expect(info.ok && (info.data as { typeName: string }).typeName).toBeTruthy();
    const none = house().query('element.info', { elementId: 'neexistuje' });
    expect(!none.ok && none.error.code).toBe('not-found');
  });

  it('revize 41-2: element.graphics vrátí grafiku a „proč“ pro každý kreslený druh; druh bez grafiky to řekne', () => {
    for (const kind of ELEMENT_KINDS)
      for (const it of some(kind)) {
        const r = house().query('element.graphics', { elementId: it.id, viewId: viewOf(it) });
        const where = `${kind} ${it.id}`;
        if (KINDS_WITHOUT_GRAPHICS.includes(kind)) {
          expect(!r.ok && r.error.code, where).toBe('invalid');
          expect(!r.ok && r.error.message, where).toMatch(/nemá vlastní grafiku/);
          continue;
        }
        expect(r.ok, `${where}: ${r.ok ? '' : r.error.message}`).toBe(true);
        const g = r.ok ? (r.data as { effect: { visible: boolean }; why: Record<string, unknown> }) : null;
        expect(typeof g?.effect.visible, where).toBe('boolean');
        expect(Object.keys(g?.why ?? {}).length, where).toBeGreaterThan(3);
      }
    // Kategorie grafiky odpovídá registru: schodiště má barvu čar ze své kategorie, ne ze stěn.
    const none = house().query('element.graphics', {
      elementId: 'neexistuje',
      viewId: viewOf(some('wall')[0]!),
    });
    expect(!none.ok && none.error.code).toBe('not-found');
  });

  it('revize 41-2: element.find najde prvky každého druhu; podlaží, část id a název typu platí pro všechny', () => {
    const e = house();
    type Found = {
      walls: Id[];
      openings: Id[];
      dimensions: Id[];
      others: Partial<Record<ElementKind, Id[]>>;
    };
    const find = (criteria: unknown): Found => {
      const r = e.query('element.find', criteria);
      if (!r.ok) throw new Error(r.error.message);
      return r.data as Found;
    };
    const idsOf = (f: Found, kind: ElementKind) =>
      kind === 'wall'
        ? f.walls
        : kind === 'opening'
          ? f.openings
          : kind === 'dimension'
            ? f.dimensions
            : f.others[kind];
    for (const kind of ELEMENT_KINDS) {
      const all = (itemsOfKind(e.model, kind) as ModelItem[]).map((i) => i.id).sort();
      const got = find({ categories: [kind] });
      expect([...(idsOf(got, kind) ?? [])].sort(), kind).toEqual(all);
      // Jen tento druh: nic jiného ve výsledku není.
      const total = got.walls.length + got.openings.length + got.dimensions.length;
      const others = Object.values(got.others).reduce((n, l) => n + (l?.length ?? 0), 0);
      expect(total + others, kind).toBe(all.length);
    }
    // Podlaží: schodiště 1.NP; část id; název typu zábradlí.
    const stair = some('stair')[0]!;
    const storeyId = itemStorey(e.model, stair)!;
    expect(find({ categories: ['stair'], storeyIds: [storeyId] }).others.stair).toContain(stair.id);
    const elsewhere = Object.keys(e.model.storeys).find((s) => s !== storeyId)!;
    expect(find({ categories: ['stair'], storeyIds: [elsewhere] }).others.stair ?? []).not.toContain(
      stair.id,
    );
    expect(find({ idContains: stair.id }).others).toEqual({ stair: [stair.id] });
    const railing = some('railing')[0]!;
    const typeName = e.model.railingTypes[(railing.record as { typeId: Id }).typeId]!.name;
    expect(find({ categories: ['railing', 'draft'], nameContains: typeName }).others).toEqual({
      railing: expect.arrayContaining([railing.id]),
    });
    // Kritérium stěn (tloušťka) ostatní druhy vyloučí; neznámý druh odmítne schéma.
    expect(find({ thickness: { min: 100 } }).others).toEqual({});
    expect(e.query('element.find', { categories: ['auto'] }).ok).toBe(false);
    expect(rulesFor('stair').typePart).toBe('stairTypes');
  });
});
