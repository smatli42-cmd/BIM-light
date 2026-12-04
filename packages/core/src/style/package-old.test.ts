// Import balíčků zobrazení uložených starými verzemi programu (revize 35-1) a opakovaný import (revize 35-2).
// Balíčky ve `persistence/vzory/zobrazeni-p<verze projektu>.json` uložil tehdejší program
// (`exportDisplayPackage` nového projektu, tools/vzory/make-sample.mjs).
import { describe, expect, it } from 'vitest';
import p16 from '../persistence/vzory/zobrazeni-p16.json?raw';
import p34 from '../persistence/vzory/zobrazeni-p34.json?raw';
import p37 from '../persistence/vzory/zobrazeni-p37.json?raw';
import p62 from '../persistence/vzory/zobrazeni-p62.json?raw';
import { fixture } from '../testing/fixture.ts';
import { exportDisplayPackage, parseDisplayPackage } from './package.ts';

const OLD = { p16, p34, p37, p62 };

describe('revize 35-1: import starého balíčku v režimu „nahradit“ nesmaže, co balíček nemá', () => {
  for (const [name, text] of Object.entries(OLD))
    it(`revize 35-1: balíček ${name} – velikosti na papíře, grafika kategorií a výchozí grafika zůstanou úplné`, () => {
      const f = fixture();
      const before = f.model.display;
      const pkg = parseDisplayPackage(text);
      if (!pkg.ok) throw new Error(pkg.errors.join('; '));
      f.run('display.import', { json: text, mode: 'replace' });
      const after = f.model.display;
      expect(Object.keys(after.paperSizes).sort()).toEqual(Object.keys(before.paperSizes).sort());
      expect(Object.keys(after.categoryGraphics).sort()).toEqual(Object.keys(before.categoryGraphics).sort());
      expect(Object.keys(after.baseGraphics).sort()).toEqual(Object.keys(before.baseGraphics).sort());
      // Co balíček má, to nahradí (Revit: Přenést standardy projektu přepíše jen přenesené položky).
      expect(after.paperSizes).toMatchObject(pkg.settings.paperSizes);
      expect(after.categoryGraphics).toMatchObject(pkg.settings.categoryGraphics);
      expect(after.penTable).toEqual(pkg.settings.penTable);
    });
});

describe('revize 35-2: opakovaný import v režimu „ponechat obě“', () => {
  it('revize 35-2: druhý import téhož balíčku dá názvy „(2)“ a „(3)“, ne dva stejné', () => {
    const f = fixture();
    const json = exportDisplayPackage(f.model.display);
    f.run('display.import', { json, mode: 'keep-both' });
    f.run('display.import', { json, mode: 'keep-both' });
    const names = Object.values(f.model.display.styles).map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain('Projekt (3)');
  });
});
