// Kontrola výstupů 2026-12-29, část 6: uložit → otevřít → uložit dá do písmene stejný soubor; poškozený, useknutý nebo cizí
// soubor program odmítne srozumitelně a nikdy nespadne. Všechny ukázky projde `node tools/kontrola-vystupu.mjs`.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { parseProject, serializeProject } from './project-file.ts';

const saved = (key: string) => serializeProject(buildSample(findSample(key)!, sequentialIds()));

describe('základ 9: soubor projektu tam a zpět', () => {
  it.each(['vykresy', 'mistnosti', 'strechy-s3', 'situace', 'koupelna-osa', 'atyp-a1'])(
    'základ 9: ukázka %s po otevření a uložení má stejný obsah',
    (key) => {
      const text = saved(key);
      const r = parseProject(text);
      if (!r.ok) throw new Error(r.error);
      expect(r.issues).toEqual([]);
      expect(serializeProject(r.model) === text).toBe(true);
    },
  );

  it('základ 35: useknutý, prázdný a cizí soubor řekne, co s ním je; značka z Poznámkového bloku nevadí', () => {
    const text = saved('mistnosti');
    const error = (t: string) => {
      const r = parseProject(t);
      return r.ok ? 'otevřeno' : r.error;
    };
    for (const part of [0.01, 0.3, 0.7, 0.999])
      expect(error(text.slice(0, text.length * part))).toMatch(/^Soubor je neúplný nebo poškozený/);
    expect(error(' \n')).toBe('Soubor je prázdný');
    // Po výpadku proudu zůstane na disku soubor správné délky ze samých nul.
    expect(error('\0'.repeat(5000))).toMatch(/^Soubor je neúplný nebo poškozený/);
    for (const other of ['%PDF-1.7', '{"type":"FeatureCollection"}', '[]', 'null'])
      expect(error(other)).toBe('Soubor není projekt BIM-light');
    expect(error(`\ufeff${text}`)).toBe('otevřeno');
  });

  it('základ 35: soubor s poškozenou hodnotou se otevře, nebo odmítne, ale čtení nespadne', () => {
    const data = JSON.parse(saved('mistnosti')) as Record<string, unknown>;
    const parts = Object.entries(data).filter(([, v]) => v && typeof v === 'object');
    for (const [part, value] of parts)
      for (const bad of [null, 'text', -5, [], { a: null }]) {
        expect(() => parseProject(JSON.stringify({ ...data, [part]: bad })), part).not.toThrow();
        const [first] = Object.keys(value as object);
        const inner = { ...(value as object), ...(first && { [first]: bad }) };
        expect(
          () => parseProject(JSON.stringify({ ...data, [part]: inner })),
          `${part} ${first}`,
        ).not.toThrow();
      }
  });
});
