import { describe, expect, it } from 'vitest';
import { createCoreRegistry, drawItem, findSample } from '@bim-light/core';
import { KEY_TABLE } from '../keys/key-table.ts';
import { pageFromUrl, helpWindowUrl } from './help-state.ts';
import type { Block, Inline } from './markdown.ts';
import { findPage, HELP_PAGES, HOME_PAGE, makePage, pageSections, searchPages } from './pages.ts';

const T = 'návrh-nápovědy N1';
const r = createCoreRegistry();
const GEN = new Set(['prikazy', 'klavesy', 'dotazy', 'obsah']);

const inlines = (b: Block): Inline[] => {
  if (b.t === 'h' || b.t === 'p' || b.t === 'quote') return b.v;
  if (b.t === 'ul' || b.t === 'ol') return b.items.flat();
  if (b.t === 'table') return [...b.head.flat(), ...b.rows.flat(2)];
  return [];
};

describe(`${T}: stránky nápovědy z docs/napoveda`, () => {
  it(`${T}: stránky se načetly, rozcestník a přehledy jsou, README ne`, () => {
    expect(findPage(HOME_PAGE)).toBeDefined();
    expect(findPage('klavesy')).toBeDefined();
    expect(findPage('prikazy')).toBeDefined();
    expect(HELP_PAGES.some((p) => /README/.test(p.file))).toBe(false);
  });

  it(`${T}: každá stránka má id, název a oddíl; id se neopakují`, () => {
    const ids = HELP_PAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of HELP_PAGES) {
      expect(p.title, p.file).not.toBe(p.file);
      expect(p.section, p.file).not.toBe('Ostatní');
    }
  });

  it.each(HELP_PAGES.map((p) => [p.id, p] as const))(`${T}: %s – odkazy a generované části platí`, (_, p) => {
    for (const b of p.blocks) {
      if (b.t === 'gen') expect(GEN.has(b.what), `${p.file}: generuje ${b.what}`).toBe(true);
      if (b.t === 'gen' && b.what === 'prikazy')
        for (const g of b.args)
          expect(
            r.list().some((c) => c.group === g),
            `${p.file}: skupina ${g}`,
          ).toBe(true);
      if (b.t === 'gen' && b.what === 'klavesy')
        for (const c of b.args)
          expect(
            KEY_TABLE.some((e) => e.context === c),
            `${p.file}: kontext ${c}`,
          ).toBe(true);
      for (const x of inlines(b)) {
        if (x.t === 'link' && x.href.startsWith('napoveda:')) {
          const [id = ''] = x.href.slice(9).split('#');
          expect(findPage(id), `${p.file}: odkaz ${x.href}`).toBeDefined();
        }
        if (x.t === 'link' && x.href.startsWith('ukazka:'))
          expect(findSample(x.href.slice(7)), `${p.file}: ${x.href}`).toBeDefined();
        // Kód tvaru „skupina.příkaz“ musí být příkaz, dotaz nebo klíč položky kresby (popis se neopisuje).
        if (x.t === 'code' && /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/.test(x.v))
          expect(!!r.get(x.v) || !!r.getQuery(x.v) || !!drawItem(x.v), `${p.file}: ${x.v}`).toBe(true);
      }
    }
    for (const g of p.groups)
      expect(
        r.list().some((c) => c.group === g),
        `${p.file}: skupina ${g}`,
      ).toBe(true);
  });

  it(`${T}: rozcestník po oddílech bez sebe sama, Začínáme první`, () => {
    const sections = pageSections();
    expect(sections[0]?.[0]).toBe('Začínáme');
    expect(sections.flatMap(([, ps]) => ps).some((p) => p.id === HOME_PAGE)).toBe(false);
  });

  it(`${T}: hledání – název má přednost před textem`, () => {
    const found = searchPages('klávesy');
    expect(found[0]?.id).toBe('klavesy');
    expect(found.length).toBeGreaterThan(1);
    expect(searchPages('  ')).toEqual([]);
  });

  it('návrhy 12-30 / A10: slova v jakémkoli pořadí a tvaru, i bez háčků', () => {
    const ids = (q: string) => searchPages(q).map((p) => p.id);
    expect(ids('kreslit stěnu')).toContain('prvni-kroky');
    expect(ids('stěny kreslení')).toContain('prvni-kroky');
    expect([...ids('stena')].sort()).toEqual([...ids('stěna')].sort());
    expect(ids('okna')).toEqual(expect.arrayContaining(ids('okno')));
    expect(ids('xyzq')).toEqual([]);
  });

  it('návrhy 12-30 / A10: název před textem, celá fráze před rozházenými slovy', () => {
    const page = (id: string, title: string, text: string) =>
      makePage(`${id}.md`, `---\nnazev: ${title}\n---\n${text}`);
    const pages = [
      page('slova', 'Jiné', 'Stěny se dají kreslit.'),
      page('fraze', 'Další', 'Jak kreslit stěny.'),
      page('nazev', 'Stěny a kreslení', 'nic'),
      page('nazev-fraze', 'Kreslit stěny', 'nic'),
    ];
    expect(searchPages('kreslit stěny', pages).map((p) => p.id)).toEqual([
      'nazev-fraze',
      'nazev',
      'fraze',
      'slova',
    ]);
  });

  it('návrhy 12-30 / A10: co našlo dřívější hledání, najde i nové', () => {
    for (const q of [
      'klávesy',
      'nakreslit stěnu',
      'první kroky',
      'vytisknout',
      'okn',
      'řez',
      'S-JTSK',
      'Ctrl+Z',
    ]) {
      const s = q.toLowerCase();
      const old = HELP_PAGES.filter((p) => `${p.title}\n${p.text}`.toLowerCase().includes(s)).map(
        (p) => p.id,
      );
      expect(old.length, q).toBeGreaterThan(0);
      expect(
        searchPages(q).map((p) => p.id),
        q,
      ).toEqual(expect.arrayContaining(old));
    }
  });

  it('nález 2026-12-30: nový uživatel najde první kroky hledáním i na rozcestníku', () => {
    for (const q of ['nakreslit stěnu', 'první kroky', 'vytisknout'])
      expect(
        searchPages(q).map((p) => p.id),
        q,
      ).toContain('prvni-kroky');
    const links = findPage(HOME_PAGE)
      ?.blocks.flatMap(inlines)
      .filter((x) => x.t === 'link');
    expect(links?.map((x) => x.t === 'link' && x.href)).toContain('napoveda:prvni-kroky');
  });

  it(`${T}: hlavička stránky se přečte, chybějící id = název souboru`, () => {
    const p = makePage('x/steny.md', '---\nnazev: Stěny\nskupiny: [Stěna, Typ stěny]\n---\n# A\ntext');
    expect(p.id).toBe('steny');
    expect(p.groups).toEqual(['Stěna', 'Typ stěny']);
    expect(p.blocks[0]).toMatchObject({ t: 'h', id: 'a' });
  });

  it(`${T}: ?napoveda= otevře stránku, prázdné = rozcestník; adresa samostatného okna`, () => {
    expect(pageFromUrl('?napoveda=klavesy')).toBe('klavesy');
    expect(pageFromUrl('?napoveda')).toBe(HOME_PAGE);
    expect(pageFromUrl('?ukazka=dum')).toBeNull();
    expect(helpWindowUrl('https://a.cz/BIM-light/?ukazka=dum#x', 'steny')).toBe(
      'https://a.cz/BIM-light/?napoveda=steny&okno',
    );
  });
});
