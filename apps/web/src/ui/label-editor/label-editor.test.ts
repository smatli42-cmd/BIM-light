// Okno editoru popisek: úpravy řádků a věty (docs/maketa-editor-popisek.md, docs/navrh-editor-popisek.md P2).
import {
  BUILTIN_LABEL_TYPES,
  createEmptyProject,
  sequentialIds,
  type LabelRow,
  type LabelType,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { addField, moveRow, toSlots, withField, withoutField, withText } from './row-edit.ts';
import {
  impactText,
  leaderSummary,
  listedTypes,
  otherTypeText,
  rowsSummary,
  shapeSummary,
  textSummary,
  typeSub,
} from './texts.ts';

const [circle, size, text] = BUILTIN_LABEL_TYPES as [LabelType, LabelType, LabelType];
const row: LabelRow = { parts: [{ field: 'width' }, { text: ' × ' }, { field: 'depth' }], place: 'below' };

describe('navrh-editor-popisek P2 / úpravy řádku', () => {
  it('řádek má místo pro text před, mezi i za poli', () => {
    expect(toSlots(row).texts).toEqual(['', ' × ', '']);
    expect(withText(row, 0, 'š. ').parts).toEqual([{ text: 'š. ' }, ...row.parts]);
    expect(withText(row, 1, '').parts).toEqual([{ field: 'width' }, { field: 'depth' }]);
    expect(withText(row, 2, ' mm').place).toBe('below');
  });

  it('přidané pole: mezi rozměry „ × “, jinde mezera, za napsaným textem nic', () => {
    expect(addField('furniture', { parts: [{ field: 'width' }] }, 'depth').parts).toEqual(row.parts);
    expect(addField('furniture', { parts: [{ field: 'mark' }] }, 'name').parts[1]).toEqual({ text: ' ' });
    expect(addField('furniture', { parts: [{ text: 'mat.: ' }] }, 'material').parts).toHaveLength(2);
    expect(addField('furniture', { parts: [] }, 'mark').parts).toEqual([{ field: 'mark' }]);
  });

  it('odebrané pole vezme s sebou oddělovač; změna pole nechá ostatní', () => {
    expect(withoutField(row, 0).parts).toEqual([{ field: 'depth' }]);
    expect(withoutField(row, 1).parts).toEqual([{ field: 'width' }]);
    expect(withField(row, 1, { field: 'depth', suffix: ' mm' }).parts[2]).toEqual({
      field: 'depth',
      suffix: ' mm',
    });
  });

  it('přesun řádku mění jen pořadí', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((t): LabelRow => ({ parts: [{ text: t }] }));
    expect(moveRow([a!, b!, c!], 0, 2)).toEqual([b, c, a]);
    expect(moveRow([a!, b!, c!], 2, 0)).toEqual([c, a, b]);
  });
});

describe('maketa-editor-popisek / souhrny a věty', () => {
  it('sbalená sekce ukazuje hodnoty', () => {
    expect(rowsSummary(size)).toBe('Označení / Šířka × Hloubka');
    expect(rowsSummary({ ...circle, rows: [...circle.rows, { parts: [] }] })).toBe(
      'Označení / prázdný řádek',
    );
    expect(shapeSummary(circle)).toBe('kolečko 8 mm');
    expect(shapeSummary(text)).toBe('polička · písmo 2,5 mm');
    expect(textSummary({ ...circle, shape: { ...circle.shape, fill: null } }, 2)).toBe(
      'podle stylu · 2,5 mm · pero 2 · bez výplně',
    );
    expect(leaderSummary(text)).toBe('automaticky · rovná · tečka');
    expect(leaderSummary({ ...text, leader: { ...text.leader, show: 'off' } })).toBe('nikdy');
  });

  it('maketa-editor-popisek P11 / seznam: výchozí první, kopie hned za předlohou', () => {
    const { display } = createEmptyProject(sequentialIds());
    const copy = { ...circle, id: 'k2', name: 'Kolečko (2)' };
    const all = Object.fromEntries([size, text, copy, circle].map((t) => [t.id, t]));
    expect(listedTypes({ ...display, labelTypes: all }, 'furniture').map((t) => t.name)).toEqual([
      'Kolečko',
      'Kolečko (2)',
      'Kolečko a rozměr',
      'Text s čarou',
    ]);
  });

  it('počty česky: 1 popisky v 1 pohledu, 2 popisek ve 2, 14 popisek v 6 pohledech', () => {
    const use = (n: number, places: number) => ({
      ...{ count: n, hidden: 0, labelIds: [], openings: [], wallTagIds: [], inSections: 0 },
      places: Array.from({ length: places }, (_, i) => ({ id: String(i), name: '', count: 1 })),
    });
    expect(impactText(use(14, 6))).toBe('Změna se projeví u 14 popisek v 6 pohledech');
    expect(impactText(use(2, 2))).toBe('Změna se projeví u 2 popisek ve 2 pohledech');
    expect(impactText(use(1, 1))).toBe('Změna se projeví u 1 popisky v 1 pohledu');
    expect(typeSub(true, use(14, 6))).toBe('výchozí · 14 popisek');
    expect(typeSub(false, use(0, 0))).toBe('nepoužitý');
    expect(typeSub(true, { count: 0, hidden: 3 })).toBe('výchozí · teď skryté');
    expect(otherTypeText(2, 'nábytku', 'Text s čarou')).toBe(
      '2 popisky nábytku mají typ Text s čarou. Ty se nezmění.',
    );
  });
});
