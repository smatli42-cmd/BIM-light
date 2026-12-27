// Automatická kóta výkresu kusu myší (VK2712-1; „levý klik místo pravého“): klik na číslo společné řady linky otevře
// nabídku, Smazat kótu smaže jen ji, Zpět i Obnovit smazané kóty ji vrátí.
import { describe, expect, it } from 'vitest';
import { drawSection, type Section } from '@bim-light/core';
import { driveSection, sampleSession } from '../../testing/section-driver.ts';

const T = 'fronta-nalezu VK2712-1';

function front(key: string) {
  const s = sampleSession(key);
  const sec = Object.values(s.model.sections).find((x) => x.piece?.side === 'front') as Section;
  const numbers = () =>
    drawSection(s.model, sec.id).primitives.flatMap((p) =>
      p.kind === 'text' && p.source.dimensionId?.startsWith('cabinet:') ? [p] : [],
    );
  const at = (text: string) => {
    const t = numbers().find((p) => p.text === text);
    if (!t) throw new Error(`kóta ${text} chybí`);
    return t.at;
  };
  const choose = (label: string) => {
    const it = s.menu?.items.find((x) => x.label === label);
    if (!it) throw new Error(`v nabídce chybí ${label}`);
    s.menu = null;
    it.action();
  };
  return { s, d: driveSection(s, sec.id), numbers, at, choose };
}

describe(`${T}: smazání jedné kóty společné řady myší`, () => {
  it(`${T}: klik na „3 050“ → Smazat kótu ubere jen celkovou míru, Zpět ji vrátí`, () => {
    const { s, d, numbers, at, choose } = front('vykres-linky');
    const before = numbers().map((p) => p.source.dimensionId);
    const p = at('3 050');
    d.click(p.x, p.y);
    expect(s.menu?.title).toBe('Automatická kóta');
    expect(s.menu?.items.map((x) => x.label)).toEqual(['Smazat kótu', 'Kótovací styl…']);
    choose('Smazat kótu');
    expect(d.names()).toEqual(['cabinet.hideAutoDims']);
    expect(numbers()).toHaveLength(before.length - 1);
    expect(() => at('3 050')).toThrow();
    s.undo();
    expect(numbers().map((x) => x.source.dimensionId)).toEqual(before);
  });

  it(`${T}: Obnovit smazané kóty vrátí všechny jedním krokem; klik do kresby dál vybírá skříň`, () => {
    const { s, d, numbers, at, choose } = front('vykres-linky');
    const count = numbers().length;
    for (const text of ['3 050', '764']) {
      const p = at(text);
      d.click(p.x, p.y);
      choose('Smazat kótu');
    }
    expect(numbers()).toHaveLength(count - 2);
    const p = at('2 170');
    d.click(p.x, p.y);
    choose('Obnovit smazané kóty');
    expect(numbers()).toHaveLength(count);
    s.undo();
    expect(numbers()).toHaveLength(count - 2);
    d.click(1000, 400);
    expect(s.menu).toBeNull();
    expect(s.selection.empty).toBe(false);
  });

  it(`${T}: stejně jde smazat kóta ve výkresu jedné skříně`, () => {
    const { s, d, numbers, at, choose } = front('vykres-kusu');
    const count = numbers().length;
    const p = at('964');
    d.click(p.x, p.y);
    choose('Smazat kótu');
    expect(numbers()).toHaveLength(count - 1);
    s.undo();
    expect(numbers()).toHaveLength(count);
  });
});
