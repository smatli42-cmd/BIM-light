// Výběr v dialogu Převzít nastavení (návrh šablon a pohledů 5.1, 5.3): zaškrtnutí části a položky, rychlé volby
// podle stavu a slovní popis toho, co se stane (⚠ počet prvků u přepsaného typu).
import { TEMPLATE_NEWS, type StandardsPreview, type StandardsPreviewPart } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import {
  actionText,
  partCheck,
  partsParam,
  pickByState,
  summaryText,
  toggleItem,
  togglePart,
} from './selection.ts';

const item = (id: string, state: StandardsPreview['parts'][number]['items'][number]['state']) => ({
  id,
  name: id,
  state,
  as: id,
  targetId: id,
  selected: false,
  dependency: false,
  action: null,
});
const part = (key: string, ...items: ReturnType<typeof item>[]): StandardsPreviewPart => ({
  key,
  label: key,
  group: 'display',
  mode: 'overwrite',
  items,
  unavailable: [],
});

describe('navrh-sablony-pohledy / část 5.1: výběr v dialogu', () => {
  it('navrh-sablony-pohledy / část 5.1: část jde zaškrtnout celou, položku zvlášť; prázdné části do parametru nejdou', () => {
    const styles = part('styles', item('a', 'new'), item('b', 'same'));
    let picked = togglePart({}, styles);
    expect(partCheck(picked, styles)).toBe('all');
    picked = toggleItem(picked, 'styles', 'b');
    expect(partCheck(picked, styles)).toBe('some');
    expect(partsParam({ ...picked, views: [] })).toEqual({ styles: ['a'] });
    expect(partCheck(togglePart(togglePart({}, styles), styles), styles)).toBe('none');
  });

  it('navrh-sablony-pohledy / část 5.3: „jen změny šablony“ vybere novinky a změny šablony, ne změny projektu', () => {
    const preview = {
      parts: [
        part('styles', item('n', 'new'), item('t', 'template-changed'), item('p', 'project-changed')),
        part('wallTypes', item('b', 'both-changed'), item('s', 'same')),
      ],
    } as unknown as StandardsPreview;
    expect(pickByState(preview, TEMPLATE_NEWS)).toEqual({ styles: ['n', 't'] });
  });

  it('navrh-sablony-pohledy / část 5.1: přepsaný typ hlásí ⚠ s počtem prvků, kopie svůj nový název', () => {
    const base = { name: 'Zdivo 300', as: 'Zdivo 300' };
    expect(actionText({ ...base, action: 'overwrite', elements: 23 }, 'projekt')).toBe(
      'přepíše se ⚠ změní 23 prvků',
    );
    expect(actionText({ ...base, action: 'overwrite', views: 2 }, 'projekt')).toBe(
      'přepíše se ⚠ změní 2 pohledy',
    );
    expect(actionText({ ...base, action: 'overwrite', sheets: 3 }, 'projekt')).toBe(
      'přepíše se ⚠ změní 3 výkresy',
    );
    expect(actionText({ ...base, action: 'rename', as: 'Zdivo 300 (2)' }, 'projekt')).toBe(
      'přidá se jako „Zdivo 300 (2)“',
    );
    expect(actionText({ ...base, action: 'skip' }, 'šablona')).toBe('zůstane (šablona má jiný obsah)');
    const counts = { add: 3, overwrite: 2, rename: 1, same: 5, skip: 0 };
    expect(summaryText({ counts, elementsChanged: 14, viewsChanged: 0 })).toBe(
      'Přibude 3, přepíše se 2 (změní 14 prvků), jako kopie 1.',
    );
    expect(
      summaryText({
        counts: { ...counts, add: 0, overwrite: 0, rename: 0 },
        elementsChanged: 0,
        viewsChanged: 0,
      }),
    ).toMatch(/Není vybráno nic/);
  });
});
