// Návrh nastavení zobrazení (2026-12-08) část 2.2 a hlídač 6: katalog položek kresby je úplný – každá položka
// má název, popis, tři tovární hodnoty a popsané volby; klíče jsou jedinečné. Rychlé volby panelu Vrstvy
// (dřívější DRAWING_PARTS) jsou tytéž položky ve stejném pořadí a se stejnými výchozími stavy.
import { describe, expect, it } from 'vitest';
import { LINE_TYPES } from '../../line-type/library.ts';
import { ELEMENT_KINDS } from '../../rules/cross-rules.ts';
import { DRAWING_PARTS } from '../parts.ts';
import { DRAW_ITEMS, DRAW_ITEM_GROUPS, drawItem } from './catalog.ts';
import { defaultLineMeanings, LINE_MEANING_DEFS } from './meanings.ts';
import { LINE_MEANING_KEYS, PEN_REFS } from './types.ts';

const K = 'návrh nastavení zobrazení 2.2';
const DETAILS = ['coarse', 'medium', 'fine'] as const;

describe('návrh nastavení zobrazení 2.2: katalog položek kresby', () => {
  it(`${K}: klíče položek jsou jedinečné a mají tvar druh.název`, () => {
    const keys = DRAW_ITEMS.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toMatch(/^[a-zA-Z]+\.[a-zA-Z]+$/);
  });

  it.each(DRAW_ITEMS.map((i) => [i.key, i] as const))(`${K} / hlídač 6: %s má úplný popis`, (_, item) => {
    expect(item.label.length).toBeGreaterThan(3);
    expect(item.description.length).toBeGreaterThan(15);
    expect(item.group.length).toBeGreaterThan(2);
    expect(item.views.length).toBeGreaterThan(0);
    expect([...ELEMENT_KINDS, 'site'] as readonly string[]).toContain(item.kind);
    if (item.line) expect(LINE_MEANING_KEYS).toContain(item.line);
    for (const d of DETAILS) {
      const v = item.defaults[d];
      // Položka jen s volbami (písmo výkresu, NZ6) viditelnost nemá.
      const always = 'always' in item && item.always;
      expect(typeof v.visible, `${d}: tovární viditelnost`).toBe(always ? 'undefined' : 'boolean');
      // Každá volba má v každé podrobnosti tovární hodnotu (jinak by generátor dostal undefined).
      for (const name of Object.keys(item.options ?? {})) expect(v.options?.[name]).toBeDefined();
      // Položka bez významu čáry umí jen vidět / skrýt a své volby (rozsah skladby, NZ4).
      if (!item.line)
        expect(Object.keys(v)).toEqual([
          ...(always ? [] : ['visible']),
          ...(item.options ? ['options'] : []),
        ]);
    }
    for (const o of Object.values(item.options ?? {})) {
      expect(o.label.length).toBeGreaterThan(1);
      expect(o.description.length).toBeGreaterThan(3);
      // Výčet má v okně české názvy hodnot, ne slova z příkazu.
      const names = 'names' in o ? o.names : undefined;
      // Pořadí určuje `enum`; klíče z celých čísel („1“) dává JavaScript vždy dopředu, proto se řadí.
      if ('enum' in o) expect(Object.keys(names ?? {}).sort()).toEqual([...(o.enum ?? [])].sort());
    }
  });

  it(`${K}: skupiny jsou v pořadí katalogu a každá položka jde najít klíčem`, () => {
    expect(DRAW_ITEM_GROUPS[0]).toBe('Stěny');
    for (const i of DRAW_ITEMS) expect(drawItem(i.key)).toBe(i);
    expect(drawItem('nic.neni')).toBeUndefined();
  });

  it(`${K} 2.5 + NZ3: rychlé volby panelu Vrstvy – okna a dveře každé zvlášť, výchozí stav beze změny`, () => {
    // Později přidané volby (stínění: návrh venkovních žaluzií) výchozí stav ostatních nemění.
    const added = /^window\.plan(Opening|Tilt)$|\.shading/;
    const before = DRAWING_PARTS.filter((p) => !added.test(p.key));
    expect(before.map((p) => [p.key, p.study, p.project])).toEqual([
      ['wall.sectionTag', false, false],
      ['window.viewOpening', true, true],
      ['window.tag', false, true],
      ['window.viewTag', false, false],
      ['window.planHardware', false, true],
      ['window.sills', false, true],
      ['window.viewHardware', false, true],
      ['door.planSwing', true, true],
      ['door.viewOpening', true, true],
      ['door.label', false, true],
      ['door.tag', false, false],
      ['door.viewTag', false, false],
      ['door.viewLabel', false, false],
      ['door.planHardware', false, true],
      ['door.sills', false, true],
      ['door.viewHardware', false, true],
      ['dimension.openingHeight', true, true],
      ['dimension.openingSill', false, true],
      ['dimension.openingLevels', false, true],
      ['beam.tag', false, false],
      ['beam.label', false, false],
      ['room.tagLeader', true, true],
    ]);
  });
});

describe('návrh nastavení zobrazení 2.1: významy čar', () => {
  it('návrh 2.1: tovární tabulka = dřívější konstanty LINE_USE a ABOVE_PEN (kresba se nemění; nad řezem drobná dvojčerchovaná – STAV-okna-dvere RC 50)', () => {
    expect(defaultLineMeanings()).toEqual({
      cut: { pen: 'cut', lineType: 'element' },
      projection: { pen: 'projection', lineType: 'element' },
      layer: { pen: 'layer', lineType: 'element' },
      above: { pen: 5, lineType: 'dash-double-dot-fine' },
      hidden: { pen: 'projection', lineType: 'dashed' },
      axis: { pen: 'layer', lineType: 'dash-dot' },
      sectionPlane: { pen: 'projection', lineType: 'dash-dot' },
      boundary: { pen: 'layer', lineType: 'dashed' },
      // Tenké čáry schodiště a zábradlí v půdorysu (pokyn uživatele 2026-12-09).
      stairs: { pen: 1, lineType: 'element' },
      stairsAbove: { pen: 1, lineType: 'dash-double-dot-fine' },
      stairsHidden: { pen: 1, lineType: 'dashed' },
    });
  });

  it('návrh 2.1: každý význam má název, popis a platnou tovární hodnotu', () => {
    expect(LINE_MEANING_DEFS.map((d) => d.key)).toEqual([...LINE_MEANING_KEYS]);
    for (const d of LINE_MEANING_DEFS) {
      expect(d.label.length).toBeGreaterThan(2);
      expect(d.description.length).toBeGreaterThan(10);
      const { pen, lineType } = d.factory;
      expect(typeof pen === 'number' ? pen >= 1 : PEN_REFS.includes(pen)).toBe(true);
      expect(lineType === 'element' || (LINE_TYPES as readonly string[]).includes(lineType)).toBe(true);
    }
  });
});
