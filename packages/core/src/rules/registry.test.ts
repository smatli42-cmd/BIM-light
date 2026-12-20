import { describe, expect, it } from 'vitest';
import { MEMBER_KINDS } from '../group/members.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { RECORD_PARTS } from '../integrity/names.ts';
import { CATEGORIES } from '../model/categories.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { MOVERS } from '../transform/registry.ts';
import { SELECTION_KEYS } from '../transform/types.ts';
import { CROSS_RULES, ELEMENT_KINDS, rulesFor } from './cross-rules.ts';
import {
  allItems,
  ITEM_PARTS,
  itemOf,
  itemSection,
  itemStorey,
  kindName,
  kindOfKey,
  selectionByKind,
  storeyItems,
  updateItems,
} from './items.ts';
import { DEFINITION_PARTS } from './parts.ts';

const house = (() => {
  let m: Model | undefined;
  return () => (m ??= buildSample(findSample('dum')!, sequentialIds()));
})();
const records = (m: Model, part: (typeof RECORD_PARTS)[number]) =>
  Object.values(m[part] as Record<Id, { id: Id }>);

describe('revize 01-10, 06-4: registr druhů prvků (rozšíření tabulky základu 7)', () => {
  it('revize 01-10: každá část modelu se záznamy podle id je druh prvku v registru, nebo vyjmenovaná definice', () => {
    expect([...ITEM_PARTS, ...DEFINITION_PARTS].sort()).toEqual([...RECORD_PARTS].sort());
  });

  it('revize 01-10: každý záznam modelu v částech s prvky má svůj druh (Rodinný dům)', () => {
    const m = house();
    const items = allItems(m);
    const total = ITEM_PARTS.reduce((n, p) => n + records(m, p).length, 0);
    expect(items.length).toBe(total);
    expect(new Set(items.map((i) => i.id)).size).toBe(total);
    for (const it of items) expect(itemOf(m, it.id)).toEqual(it);
    expect(itemOf(m, 'neexistuje')).toBeNull();
    // Ukázkový dům má od každé skupiny druhů aspoň něco (jinak by test nic nehlídal).
    const kinds = new Set(items.map((i) => i.kind));
    for (const k of [
      'wall',
      'slab',
      'roof',
      'opening',
      'room',
      'dimension',
      'tag',
      'stair',
      'electro',
      'draft',
    ])
      expect(kinds, k).toContain(k);
  });

  it('revize 06-4: sloupce registru odpovídají záznamům – podlaží, řez, kategorie, typ (Rodinný dům)', () => {
    const m = house();
    // Kresba definice bloku (značka Z1 v ukázce) nepatří podlaží ani řezu – je to obsah knihovny, ne prvek.
    const definition = (it: { record: unknown }) =>
      (it.record as { owner?: { kind?: string } }).owner?.kind === 'block';
    for (const it of allItems(m).filter((x) => !definition(x))) {
      const r = rulesFor(it.kind);
      const rec = it.record as {
        category?: string;
        typeId?: Id;
        annotationLayerId?: Id;
        height?: { baseStoreyId?: Id } | number | null;
      };
      const where = `${it.kind} ${it.id}`;
      if (r.home === 'storey' || r.home === 'roof')
        expect(m.storeys[itemStorey(m, it) ?? ''], where).toBeTruthy();
      if (r.home === 'section') expect(m.sections[itemSection(it) ?? ''], where).toBeTruthy();
      if (r.home === 'owner') expect(itemStorey(m, it) ?? itemSection(it), where).toBeTruthy();
      if (rec.category !== undefined) expect(rec.category, where).toBe(r.category);
      if (r.typePart) expect((m[r.typePart] as Record<Id, unknown>)[rec.typeId ?? ''], where).toBeTruthy();
      expect(rec.annotationLayerId !== undefined, where).toBe(r.annotation);
      const bound = !!rec.height && typeof rec.height === 'object' && !!rec.height.baseStoreyId;
      expect(bound, where).toBe(r.heightBound);
    }
  });

  it('revize 06-4: kategorie v registru jsou z pevného seznamu kategorií a každý druh má název', () => {
    for (const k of ELEMENT_KINDS) {
      const c = rulesFor(k).category;
      if (c) expect(CATEGORIES).toContain(c);
      expect(kindName(k)[0].length, k).toBeGreaterThan(2);
    }
  });

  it('revize 07-4: každý klíč SELECTION_KEYS odpovídá právě jednomu druhu a každý druh s klíčem má posunovač', () => {
    const keys = ELEMENT_KINDS.flatMap((k) => rulesFor(k).selectionKey ?? []);
    expect([...keys].sort()).toEqual([...SELECTION_KEYS].sort());
    expect(new Set(keys).size).toBe(keys.length);
    expect(MOVERS.map((mv) => mv.key).sort()).toEqual([...SELECTION_KEYS].sort());
    for (const key of SELECTION_KEYS) expect(rulesFor(kindOfKey(key)).selectionKey).toBe(key);
  });

  it('revize 08-1: druhy členů skupin jsou právě ty, které registr označí jako členy', () => {
    const fromRegistry = new Set(ELEMENT_KINDS.flatMap((k) => rulesFor(k).groupMember ?? []));
    expect([...fromRegistry].sort()).toEqual([...MEMBER_KINDS].sort());
  });

  it('základ 7: druh, který se v půdorysu vybírá, má klíč výběru; hostitelé jsou druhy z registru', () => {
    for (const k of ELEMENT_KINDS) {
      const r = rulesFor(k);
      if (r.selectable && r.home !== 'section') expect(r.selectionKey, k).not.toBeNull();
      for (const h of r.hosts) expect(CROSS_RULES[h], `${k} hostí ${h}`).toBeTruthy();
    }
  });

  it('revize 06-1: prvky podlaží – jen to, co na podlaží přímo leží, rozdělené podle klíčů výběru', () => {
    const m = house();
    const storeyId = Object.values(m.storeys).find((s) => s.name === '1.NP')!.id;
    const items = storeyItems(m, storeyId);
    expect(items.length).toBeGreaterThan(10);
    for (const it of items) expect(itemStorey(m, it)).toBe(storeyId);
    const kinds = new Set(items.map((i) => i.kind));
    for (const k of ['roofFrame', 'dormer', 'section', 'levelDim']) expect(kinds).not.toContain(k);
    const sel = selectionByKind(
      m,
      items.map((i) => i.id),
    );
    expect(sel.wallIds?.length).toBe(items.filter((i) => i.kind === 'wall').length);
    expect(Object.keys(sel).every((k) => (SELECTION_KEYS as readonly string[]).includes(k))).toBe(true);
  });

  it('revize 01-10: hromadná úprava záznamů podle id nechá ostatní části modelu na pokoji', () => {
    const m = house();
    const wall = allItems(m).find((i) => i.kind === 'wall')!;
    const stair = allItems(m).find((i) => i.kind === 'stair')!;
    const out = updateItems(
      m,
      [wall.id, stair.id, 'neexistuje'],
      (it) => ({ ...it.record, mark: 'X' }) as never,
    );
    expect((out.elements[wall.id] as { mark?: string }).mark).toBe('X');
    expect((out.stairs[stair.id] as { mark?: string }).mark).toBe('X');
    expect(out.openings).toBe(m.openings);
    expect(updateItems(m, [], (it) => it.record)).toBe(m);
  });
});
