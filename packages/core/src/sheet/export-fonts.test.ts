// Písma pro export do PDF (zadání exportu PDF 2026-12-22, bod 4).
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { modelFonts } from './export-fonts.ts';

describe('export PDF: písma', () => {
  it('export PDF 4: najde písmo kót i písmo výkresu ze stylu, každé jednou', () => {
    const fonts = modelFonts(buildSample(findSample('pismo-kot')!, sequentialIds()));
    expect(fonts).toEqual(expect.arrayContaining(['Times New Roman', 'Arial Narrow']));
    expect(new Set(fonts).size).toBe(fonts.length);
  });

  it('export PDF 4 / navrh-nastaveni-zobrazeni NZ6: výchozí písmo výkresu je v seznamu, i když ho styl nemá uložené', () => {
    expect(modelFonts(createEmptyProject(sequentialIds(), 'Nový'))).toContain('ISOCPEUR');
  });
});
