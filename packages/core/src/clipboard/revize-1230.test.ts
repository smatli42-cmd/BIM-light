// Revize přenosu mezi projekty 2026-12-30: kopie musí mít stejnou geometrii, kóty a označení jako předloha – i dům
// přes víc podlaží v jednom výběru, podlaží vkládaná po sobě a prvky se skrytou vazbou (deska podle místnosti).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { planLevelTexts } from '../level-dim/plan.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { allItems, itemStorey, selectionByKind } from '../rules/items.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { allTags, roofTags } from '../window/tags.ts';

const P = 'STAV-kopie-mezi-projekty / revize 2026-12-30';
const sample = (key: string) =>
  buildSample(
    SAMPLES.find((s) => s.key === key)!,
    sequentialIds(),
  );
const levels = (m: Model) => Object.values(m.storeys).sort((a, b) => a.elevation - b.elevation);

/** Prvky podlaží (bez kresby bloků, razítek a řezů). */
const itemsOn = (m: Model, storeys: readonly Id[]) =>
  allItems(m).filter(
    (i) =>
      storeys.includes(itemStorey(m, i) ?? '') && (i.kind !== 'draft' || i.record.owner.kind === 'storey'),
  );

/** Prázdný projekt se stejnými výškami podlaží; `count` = jen tolik spodních. */
function emptyLike(m: Model, count = 99): Editor {
  const newId = sequentialIds(5);
  const e = new Editor(createEmptyProject(newId, 'Cíl'), { registry: createCoreRegistry(), newId });
  const [first] = levels(e.model);
  const rows = levels(m).slice(0, count);
  const storeys = rows.map((s, i) => ({
    ...first!,
    id: i ? newId() : first!.id,
    name: s.name,
    elevation: s.elevation,
    height: s.height,
  }));
  const model = { ...e.model, storeys: Object.fromEntries(storeys.map((s) => [s.id, s])) };
  return new Editor(model, { registry: createCoreRegistry(), newId });
}

function paste(from: Model, to: Editor, ids: readonly Id[], level: number) {
  const pack = new Editor(from, { registry: createCoreRegistry(), newId: sequentialIds(2) }).query(
    'clipboard.pack',
    { ids },
  );
  if (!pack.ok) throw new Error(pack.error.message);
  return to.execute('clipboard.paste', { package: pack.data, storeyId: levels(to.model)[level]!.id });
}

const counts = (m: Model) => {
  const out: Record<string, number> = {};
  for (const i of itemsOn(m, Object.keys(m.storeys))) {
    // Krov a vikýř jsou v kopii samostatné díly (RD-42).
    if (i.kind === 'roofFrame' || i.kind === 'dormer') continue;
    const key = `${m.storeys[itemStorey(m, i) ?? '']?.name}/${i.kind}`;
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
};
const tags = (m: Model) => [...allTags(m).values(), ...roofTags(m).values()].sort();
const heights = (m: Model) => Object.values(m.planLevelDims).flatMap((d) => planLevelTexts(m, d) ?? ['?']);
const maxX = (m: Model) =>
  Math.max(...Object.values(m.slabOpenings).flatMap((o) => o.outline.map((p) => Math.abs(p.x))));
/** Velikosti řad kót. */
const rows = (m: Model) => {
  const n: Record<string, number> = {};
  for (const d of Object.values(m.dimensions))
    if (d.alignGroupId) n[d.alignGroupId] = (n[d.alignGroupId] ?? 0) + 1;
  return Object.values(n)
    .filter((x) => x > 1)
    .sort();
};

function sameAsSource(m: Model, e: Editor) {
  expect(counts(e.model)).toEqual(counts(m));
  expect(tags(e.model)).toEqual(tags(m));
  expect(heights(e.model).sort()).toEqual(heights(m).sort());
  expect(rows(e.model)).toEqual(rows(m));
  expect(maxX(e.model)).toBeLessThan(1e5);
  expect(checkIntegrity(e.model, { errorsOnly: true })).toEqual([]);
}

describe(P, () => {
  const house = sample('dum');
  const all = itemsOn(house, Object.keys(house.storeys)).map((i) => i.id);

  it(`${P}: celý dům v jednom výběru zůstane podlaží nad podlažím a Zpět ho celý odebere`, () => {
    const e = emptyLike(house);
    const before = e.model;
    // Nejnižší podlaží s prvky je 1.NP (suterén ukázky je prázdný).
    expect(paste(house, e, all, 1).ok).toBe(true);
    sameAsSource(house, e);
    e.undo();
    expect(e.model).toBe(before);
  });

  it(`${P}: dům vkládaný po podlažích – otvor schodiště jednou, okna a dveře se stejným označením`, () => {
    const e = emptyLike(house);
    levels(house).forEach((s, i) => {
      const ids = itemsOn(house, [s.id]).map((x) => x.id);
      if (ids.length) expect(paste(house, e, ids, i).ok).toBe(true);
    });
    sameAsSource(house, e);
  });

  it(`${P}: chybí-li v cíli horní podlaží, vložení se odmítne a řekne proč`, () => {
    const e = emptyLike(house, 1);
    const before = e.model;
    const r = paste(house, e, all, 0);
    expect(r.ok ? '' : r.error.message).toMatch(/nad podlažím .* tolik podlaží není/);
    expect(e.model).toBe(before);
  });

  it(`${P}: výřez nadezdívky pod širokým vikýřem jde s vikýřem`, () => {
    const m = sample('vikyr-siroky');
    const e = emptyLike(m);
    expect(paste(m, e, itemsOn(m, Object.keys(m.storeys)).map((i) => i.id), 0).ok).toBe(true); // prettier-ignore
    expect(Object.keys(e.model.openings)).toHaveLength(Object.keys(m.openings).length);
  });
});

describe('STAV-presun-kopie / revize 2026-12-30: kopie v projektu', () => {
  const copyAll = (m: Model, params: object) => {
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5) });
    const ids = itemsOn(m, Object.keys(m.storeys)).map((i) => i.id);
    const r = e.execute('selection.copy', { ...selectionByKind(m, ids), ...params });
    if (!r.ok) throw new Error(r.error.message);
    return e.model;
  };

  it('revize 16-1: kopie střešního okna má vlastní označení', () => {
    const after = tags(copyAll(sample('stresni-okna'), { vector: { x: 40000, y: 0 } }));
    expect(new Set(after).size).toBe(after.length);
  });

  it('revize 2026-12-30: výšková kóta na podestě ukazuje po kopii se schodištěm stejnou výšku', () => {
    const m = sample('dum');
    const after = heights(copyAll(m, { vector: { x: 60000, y: 0 } }));
    expect(after.sort()).toEqual([...heights(m), ...heights(m)].sort());
  });
});
