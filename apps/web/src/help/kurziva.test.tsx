// Kurzíva v nápovědě: *Uložit* se ukazuje kurzívou, ne s hvězdičkami (převod, vykreslení, hledání, stránky).
import { render } from 'preact';
import { describe, expect, it } from 'vitest';
import { El, installDom } from '../testing/tiny-dom.ts';
import { inline, parseMarkdown, type Inline } from './markdown.ts';
import { HELP_PAGES, makePage, searchPages } from './pages.ts';

installDom();
const { BlockView } = await import('../ui/help/Markdown.tsx');

const T = 'návrh-nápovědy 6.3 / kurzíva';
const i = (v: string): Inline => ({ t: 'i', v });
const text = (v: string): Inline => ({ t: 'text', v });
const links = { page: () => undefined, sample: () => undefined };

/** Vykreslená stránka jako řádek značek a textu (bez atributů). */
function html(md: string): string {
  const root = new El('div');
  const blocks = parseMarkdown(md).map((b, k) => (
    <BlockView key={k} b={b} links={links} renderGen={() => null} />
  ));
  render(<>{blocks}</>, root as unknown as Element);
  const show = (n: El): string =>
    n.nodeType === 3 ? n.data : `<${n.localName}>${n.childNodes.map(show).join('')}</${n.localName}>`;
  return root.childNodes.map(show).join('');
}

describe(T, () => {
  it(`${T}: slovo i více slov s nabídkou, vedle tučného, s kódem a tučným uvnitř`, () => {
    expect(inline('Dej *Uložit*.')).toEqual([text('Dej '), i('Uložit'), text('.')]);
    expect(inline('(*Obsah › Nová složka…*)')).toEqual([text('('), i('Obsah › Nová složka…'), text(')')]);
    expect(inline('**Řez** *Popsat* **vše**')).toEqual([
      { t: 'b', v: 'Řez' },
      text(' '),
      i('Popsat'),
      text(' '),
      { t: 'b', v: 'vše' },
    ]);
    expect(inline('*Nástroje (`a*b`) chybí*')).toEqual([
      i('Nástroje ('),
      { t: 'code', v: 'a*b' },
      i(') chybí'),
    ]);
    expect(inline('*Popsat › **Jen některé*** popíše')).toEqual([
      i('Popsat › '),
      { t: 'b', v: 'Jen některé' },
      text(' popíše'),
    ]);
  });

  it(`${T}: vykreslí se jako <em> v nadpisu, odstavci, odrážce, tabulce i citaci`, () => {
    expect(html('## Okno *Tisk*')).toBe('<h3>Okno <em>Tisk</em></h3>');
    expect(html('*Uložit* hned')).toBe('<p><em>Uložit</em> hned</p>');
    expect(html('- *A*\n* *B › C*')).toBe('<ul><li><em>A</em></li><li><em>B › C</em></li></ul>');
    expect(html('1. *A*')).toBe('<ol><li><em>A</em></li></ol>');
    expect(html('> *A*')).toBe('<blockquote><em>A</em></blockquote>');
    expect(html('| *A* |\n|---|\n| *B* |')).toContain('<th><em>A</em></th>');
    expect(html('| *A* |\n|---|\n| *B* |')).toContain('<td><em>B</em></td>');
  });

  it.each(['2 * 3', '2 * 3 * 4', '2*3*4', 'a*b*c', '600 × 860', 'hvězdička * sama', '*začátek', 'konec*'])(
    `${T}: „%s“ zůstane textem`,
    (s) => expect(inline(s)).toEqual([text(s)]),
  );

  it(`${T}: kód s hvězdičkami zůstane kódem`, () => {
    expect(inline('`*a*` a `2*3`')).toEqual([{ t: 'code', v: '*a*' }, text(' a '), { t: 'code', v: '2*3' }]);
  });
});

describe(`${T}: stránky`, () => {
  it(`${T}: hledání najde slovo kurzívou i celou frázi přes ni, text je bez hvězdiček`, () => {
    const p = makePage('a.md', '---\nnazev: A\n---\nDej *Uložit jako*, pak **Zavřít**.');
    expect(p.text).toBe('Dej Uložit jako, pak Zavřít.');
    for (const q of ['uložit', 'dej uložit jako, pak']) expect(searchPages(q, [p]), q).toEqual([p]);
  });

  it(`${T}: cizí HTML v kurzívě zůstane textem`, () => {
    expect(inline('*<img src=x onerror=alert(1)>*')).toEqual([i('<img src=x onerror=alert(1)>')]);
    const root = new El('div');
    const [b] = parseMarkdown('*<b>x</b>*');
    if (b) render(<BlockView b={b} links={links} renderGen={() => null} />, root as unknown as Element);
    const em = root.childNodes[0]?.childNodes[0];
    expect(em?.localName).toBe('em');
    expect(em?.childNodes.map((n) => [n.nodeType, n.data])).toEqual([[3, '<b>x</b>']]);
  });

  it(`${T}: na žádné stránce nezbyla dvojice hvězdiček`, () => {
    /** Texty stránky mimo kód, každý řádek (odstavec, buňka, odrážka) zvlášť. */
    const lines = (v: unknown): string[] => {
      if (!Array.isArray(v)) return v && typeof v === 'object' ? Object.values(v).flatMap(lines) : [];
      const isLine = v.length > 0 && v.every((x) => typeof (x as Inline).v === 'string');
      if (!isLine) return v.flatMap(lines);
      return [(v as Inline[]).map((x) => (x.t === 'code' ? '' : x.v)).join('')];
    };
    const left = HELP_PAGES.flatMap((p) =>
      [p.title, ...lines(p.blocks)].filter((l) => /\*.*\*/.test(l)).map((l) => `${p.file}: ${l}`),
    );
    expect(left).toEqual([]);
    expect(HELP_PAGES.flatMap((p) => lines(p.blocks)).length).toBeGreaterThan(1000);
  });
});
