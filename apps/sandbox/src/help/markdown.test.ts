import { describe, expect, it } from 'vitest';
import { anchor, inline, parseMarkdown, splitFrontMatter } from './markdown.ts';

const T = 'návrh-nápovědy 6.3';

describe(`${T}: markdown nápovědy`, () => {
  it(`${T}: tučně, kód a odkazy v řádku`, () => {
    expect(inline('a **b** `c.d` [e](napoveda:f)')).toEqual([
      { t: 'text', v: 'a ' },
      { t: 'b', v: 'b' },
      { t: 'text', v: ' ' },
      { t: 'code', v: 'c.d' },
      { t: 'text', v: ' ' },
      { t: 'link', v: 'e', href: 'napoveda:f' },
    ]);
  });

  it(`${T}: bloky – nadpis, odstavec přes víc řádků, odrážky, číslovaný seznam, citace`, () => {
    const b = parseMarkdown(
      '## Jak kreslit\nprvní\ndruhý\n\n- a\n  pokračování\n- b\n\n1. x\n2. y\n\n> pozor',
    );
    expect(b.map((x) => x.t)).toEqual(['h', 'p', 'ul', 'ol', 'quote']);
    expect(b[0]).toMatchObject({ level: 2, id: 'jak-kreslit' });
    expect(b[1]).toMatchObject({ v: [{ t: 'text', v: 'první druhý' }] });
    expect(b[2]).toMatchObject({ items: [[{ v: 'a pokračování' }], [{ v: 'b' }]] });
  });

  it(`${T}: tabulka bez oddělovací řádky a generovaná část s argumenty`, () => {
    const b = parseMarkdown('| A | B |\n|---|---|\n| 1 | 2 |\n<!-- generuje: prikazy Stěna, Kóta -->');
    expect(b[0]).toMatchObject({
      t: 'table',
      head: [[{ v: 'A' }], [{ v: 'B' }]],
      rows: [[[{ v: '1' }], [{ v: '2' }]]],
    });
    expect(b[1]).toEqual({ t: 'gen', what: 'prikazy', args: ['Stěna', 'Kóta'] });
  });

  it(`${T}: hlavička se seznamem a komentářem; text bez hlavičky zůstane`, () => {
    const { meta, body } = splitFrontMatter('---\nid: a\nnastroje: [wall, rect]  # F1\n---\ntext');
    expect(meta).toEqual({ id: 'a', nastroje: ['wall', 'rect'] });
    expect(body).toBe('text');
    expect(splitFrontMatter('jen text').body).toBe('jen text');
  });

  it(`${T}: kotva bez diakritiky`, () => {
    expect(anchor('Typické postupy')).toBe('typicke-postupy');
  });
});
