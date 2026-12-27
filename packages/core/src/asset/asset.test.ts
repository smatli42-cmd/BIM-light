import { describe, expect, it } from 'vitest';
import { toBase64, toUtf8 } from './base64.ts';
import {
  assetFine,
  assetName,
  missingChars,
  readAsset,
  SYMBOL_KEYS,
  symbolArt,
  textArt,
  type Art,
} from './index.ts';
import { pointsOf } from './regions.ts';
import { LOGO_SVG, pngBytes, pngData } from './testing.ts';

const area = (a: Pick<Art, 'shapes'>) =>
  a.shapes.reduce(
    (s, x) =>
      s +
      x.rings.reduce((t, r, i) => {
        const p = pointsOf(r);
        const own = Math.abs(
          p.reduce((q, v, k) => q + v.x * p[(k + 1) % p.length]!.y - p[(k + 1) % p.length]!.x * v.y, 0) / 2,
        );
        return i ? t - own : t + own;
      }, 0),
    0,
  );
const svg = (body: string, attrs = 'viewBox="0 0 100 100"') => `<svg ${attrs}>${body}</svg>`;
const shapes = (body: string, attrs?: string) => {
  const a = readAsset('x.svg', svg(body, attrs));
  if (a.kind !== 'shapes') throw new Error('není SVG');
  return a;
};
const refused = (data: string) => {
  try {
    readAsset('x.svg', data);
  } catch (e) {
    return (e as Error).message;
  }
  return null;
};

describe('navrh-atyp-nabytek-2 / A6: SVG se převede na plochy', () => {
  it('logo: dvě barvy bez překryvu, poměr stran podle kresby', () => {
    const a = readAsset('C:\\loga\\logo.svg', LOGO_SVG);
    expect(a).toMatchObject({ kind: 'shapes', name: 'logo.svg', width: 1000 });
    expect(a.height).toBeCloseTo(333.33, 1);
    if (a.kind !== 'shapes') return;
    expect(a.shapes.map((s) => s.color)).toEqual(['#1d4f91', '#ffffff']);
    // Pruh má pod kruhem díru, takže plochy dají dohromady celý obdélník.
    expect(a.shapes[0]?.rings).toHaveLength(2);
    expect(area(a) / (1000 * a.height)).toBeCloseTo(1, 3);
  });
  it('původní text souboru se do projektu neuloží', () => {
    const a = readAsset('logo.svg', LOGO_SVG);
    expect(JSON.stringify(a)).not.toMatch(/<|svg xmlns|http/);
  });
  it('cesta, křivky, oblouky a posuny', () => {
    const ring = shapes(
      '<path fill-rule="evenodd" d="M0 50a50 50 0 1 0 100 0a50 50 0 1 0-100 0zM25 50a25 25 0 1 0 50 0a25 25 0 1 0-50 0z"/>',
    );
    expect(area(ring)).toBeCloseTo(Math.PI * (500 ** 2 - 250 ** 2), -4);
    const turned = shapes('<g transform="translate(10 20) rotate(90)"><rect width="40" height="10"/></g>');
    expect(turned.width / turned.height).toBeCloseTo(0.25, 3);
    const c = shapes('<path d="M0 0C0 40 100 40 100 0S50-20 0 0Q50 50 100 0T0 0z"/>');
    expect(c.shapes.length).toBeGreaterThan(0);
  });
  it('výplň nonzero: stejně točený vnitřní obrys díru neudělá, opačný ano', () => {
    const outer = 'M0 0H100V100H0Z';
    expect(shapes(`<path d="${outer}M25 25H75V75H25Z"/>`).shapes[0]?.rings).toHaveLength(1);
    expect(shapes(`<path d="${outer}M25 25V75H75V25Z"/>`).shapes[0]?.rings).toHaveLength(2);
  });
  it('tah je pás, třídy a style mají přednost, skryté a definice se nekreslí', () => {
    const line = shapes('<line x1="0" y1="50" x2="100" y2="50" stroke="#f00" stroke-width="10"/>');
    expect(line.width / line.height).toBeCloseTo(10, 1);
    expect(line.shapes[0]?.color).toBe('#ff0000');
    const css = shapes(
      '<defs><style>.a{fill:#123456}</style><clipPath id="c"><rect width="900" height="900"/></clipPath></defs>' +
        '<rect class="a" width="10" height="10"/><rect x="20" width="10" height="10" style="display:none"/>',
    );
    expect(css.shapes).toHaveLength(1);
    expect(css.shapes[0]?.color).toBe('#123456');
  });
  it('kresba za okrajem plátna se ořízne', () => {
    const a = shapes('<rect x="-100" width="200" height="50"/>');
    expect(a.width / a.height).toBeCloseTo(2, 2);
  });
  it('běžná hlavička z grafického programu projde', () => {
    const head =
      '<?xml version="1.0" encoding="utf-8"?>\n<!-- Generator -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" ' +
      '"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n';
    expect(refused(head + LOGO_SVG)).toBeNull();
    expect(refused(`data:image/svg+xml;base64,${toBase64(toUtf8(head + LOGO_SVG))}`)).toBeNull();
  });
});

describe('navrh-atyp-nabytek-2 / A6: nahraný soubor je nedůvěryhodný', () => {
  it.each([
    ['skript', '<script>alert(1)</script><rect width="9" height="9"/>', /skript/],
    ['skript s předponou', '<svg:script/>', /skript/],
    ['událost', '<rect width="9" height="9" onclick="alert(1)"/>', /skript/],
    ['událost velkými písmeny', '<rect ONLOAD="x" width="9" height="9"/>', /skript/],
    ['stránka uvnitř', '<foreignObject><p/></foreignObject>', /foreignObject/],
    ['odkaz ven', '<a xlink:href="https://example.com"><rect width="9" height="9"/></a>', /odkazuje/],
    ['javascript v odkazu', '<a href="javascript:alert(1)"><rect width="9" height="9"/></a>', /odkazuje/],
    ['obrázek', '<image href="http://example.com/x.png"/>', /obrázek/],
    ['vložený soubor', '<use href="http://example.com/x.svg#a"/>', /use/],
    ['výplň z webu', '<rect width="9" height="9" fill="url(http://example.com/a#b)"/>', /odkazuje/],
    ['výplň přes entitu', '<rect width="9" height="9" fill="&#117;rl(http://example.com/a)"/>', /odkazuje/],
    [
      'styl z webu',
      '<style>@import "http://example.com/a.css";</style><rect width="9" height="9"/>',
      /odkazuje/,
    ],
    ['styl s url', '<style>.a{fill:url("//example.com")}</style><rect width="9" height="9"/>', /odkazuje/],
    [
      'styl se skrytým url',
      '<style>.a{fill:u\\72l(//example.com)}</style><rect width="9" height="9"/>',
      /odkazuje/,
    ],
    ['animace', '<rect width="9" height="9"><animate/></rect>', /animaci/],
    ['text', '<text>logo</text>', /křivky/],
  ])('%s se odmítne', (_, body, why) => expect(refused(svg(body))).toMatch(why));

  it.each([
    [
      'entity',
      `<!DOCTYPE svg [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;">]>${svg('<rect width="9" height="9"/>')}`,
      /entity/,
    ],
    ['styl dokumentu', `<?xml-stylesheet href="http://example.com"?>${LOGO_SVG}`, /odkazuje/],
    ['useknutý soubor', LOGO_SVG.slice(0, 150), /poškozené/],
    ['nesedící značky', '<svg><g></svg></g>', /poškozené/],
    ['stránka místo SVG', '<html><body/></html>', /není SVG/],
    ['prázdné SVG', '<svg/>', /nic nakresleného/],
    ['nečíselná cesta', svg('<path d="M0 0L10 zzz"/>'), /poškozené/],
    ['obří čísla', svg('<path d="M0 0L1e300 5L3 3z"/>'), /velké/],
    ['prostý text', 'ahoj', /SVG nebo PNG/],
    ['prázdno', '', /prázdný/],
    ['nad limit', `<svg>${' '.repeat(1024 * 1024)}</svg>`, /1 MB/],
    ['nad limit v base64', `data:image/png;base64,${'A'.repeat(1_500_000)}`, /1 MB/],
    ['hluboké zanoření', `<svg>${'<g>'.repeat(5000)}`, /zanořené/],
    ['moc prvků', `<svg>${'<g/>'.repeat(20_001)}</svg>`, /prvků/],
    ['moc bodů', svg(`<path d="M0 0${'l1 1 1-1'.repeat(25_000)}z"/>`), /podrobné/],
  ])('%s se odmítne', (_, data, why) => expect(refused(data)).toMatch(why));

  it('PNG: projde celé, poškozené a podvržené ne', () => {
    expect(readAsset('a.png', pngData(6, 2))).toMatchObject({ kind: 'png', width: 6, height: 2 });
    const b64 = (b: number[]) => `data:image/png;base64,${toBase64(Uint8Array.from(b))}`;
    const good = pngBytes(6, 2);
    expect(refused(b64(good.slice(0, -5)))).toMatch(/poškozený/);
    expect(refused(b64([...good, 60, 115]))).toMatch(/poškozený/);
    expect(refused(b64(good.map((v, i) => (i === 45 ? v ^ 1 : v))))).toMatch(/poškozený/);
    expect(refused('data:image/png;base64,@@@@')).toMatch(/poškozená/);
    // Přípona ani hlavička nerozhoduje: SVG vydávané za PNG se čte (a kontroluje) jako SVG.
    const fake = toBase64(toUtf8(svg('<script/>')));
    expect(refused(`data:image/png;base64,${fake}`)).toMatch(/skript/);
    expect(refused(`data:text/html;base64,${toBase64(toUtf8('<html/>'))}`)).toMatch(/není SVG/);
  });
  const LONG = 1_000_000;
  const lines = (n: number, of: (i: number) => string) => Array.from({ length: n }, (_, i) => of(i)).join('');
  it.each([
    ['styl z písmen bez závorky', `<style>${'a'.repeat(LONG)}</style><rect width="9" height="9"/>`, null],
    ['neukončené poznámky', `<style>${'/*'.repeat(LONG / 2)}</style><rect width="9" height="9"/>`, null],
    [
      'třídy s mnoha vlastnostmi',
      `<style>${lines(40_000, (i) => `.a{p${i}:1}`)}</style><path d="M0 0h9v9z"/>`,
      null,
    ],
    ['transformace bez závorky', `<rect width="9" height="9" transform="${'a'.repeat(LONG)}"/>`, /poškozené/],
    [
      'tisíce překrytých tvarů',
      lines(9000, (i) => `<rect x="${i % 90}" width="50" height="${i % 70}9"/>`),
      /složité/,
    ],
    [
      'tisíce soustředných tvarů',
      lines(9000, (i) => `<rect x="${i}" y="${i}" width="${20_000 - 2 * i}" height="${20_000 - 2 * i}"/>`),
      /složité/,
    ],
    [
      'klikatice přes sebe',
      `<path d="M0 0${lines(9000, (i) => `L${i % 2 ? 0 : 900} ${(i * 7919) % 901}`)}z"/>`,
      /složité/,
    ],
    [
      'tisíce obrysů v cestě',
      `<path d="${lines(9000, (i) => `M${(i % 95) * 10} ${i}h5v.5h-5z`)}"/>`,
      /složité/,
    ],
    [
      'široký tah přes sebe',
      `<path fill="none" stroke="#000" stroke-width="800" d="M0 0${lines(2500, (i) => `L${i % 50} ${i % 47}`)}"/>`,
      /složité/,
    ],
  ] as const)(
    'soubor, který by program zdržel (%s), je hned vyřízený',
    (_, body, why) => {
      const from = Date.now();
      const said = refused(svg(body));
      if (why) expect(said).toMatch(why);
      else expect(said).toBeNull();
      expect(Date.now() - from).toBeLessThan(8000);
    },
    20_000,
  );
  it('podrobné, ale rozumné logo projde', () => {
    const dots = lines(
      400,
      (i) => `<circle cx="${(i % 20) * 10}" cy="${Math.floor(i / 20) * 10}" r="4" fill="#c00"/>`,
    );
    expect(refused(svg(`<rect width="200" height="200" fill="#eee"/>${dots}`, ''))).toBeNull();
  });
  it('barva se jménem vestavěné vlastnosti a druhá hlavička PNG neprojdou jako platné', () => {
    expect(shapes('<rect width="9" height="9" fill="constructor"/>').shapes[0]?.color).toBe('#333333');
    const good = pngBytes(6, 2);
    const twice = [...good.slice(0, 33), ...good.slice(8)];
    expect(refused(`data:image/png;base64,${toBase64(Uint8Array.from(twice))}`)).toMatch(/poškozený/);
  });
  it('PNG s obřím rozměrem v hlavičce se odmítne', () => {
    const big = pngBytes(1, 1);
    const wide = pngBytes(5000, 1);
    expect(refused(`data:image/png;base64,${toBase64(Uint8Array.from(wide))}`)).toMatch(/5000 × 1/);
    expect(big.length).toBeLessThan(100);
  });
  it('název souboru bez cesty a řídicích znaků', () => {
    expect(assetName('../../a/b\\logo\u0000\u202e.svg')).toBe('logo.svg');
    expect(assetName('')).toBe('logo');
  });
  it('základ 35: poškozený záznam v projektu se pozná', () => {
    const ok = { id: 'a', ...readAsset('a.png', pngData(6, 2)) } as const;
    expect(assetFine(ok)).toBe(true);
    expect(assetFine({ ...ok, data: `${(ok as { data: string }).data.slice(0, -8)}AAAAAAAA` } as never)).toBe(
      false,
    );
    expect(assetFine({ ...ok, data: 'javascript:alert(1)' } as never)).toBe(false);
    expect(
      assetFine({
        id: 'b',
        kind: 'shapes',
        name: 'x',
        width: 1,
        height: 1,
        shapes: [{ color: 'red', rings: [[1]] }],
      }),
    ).toBe(false);
    expect(assetFine(undefined)).toBe(false);
  });
});

describe('navrh-atyp-nabytek-2 / A6: text a piktogramy', () => {
  it('RECEPCE: písmena s dírami, šířka roste s textem, čeština celá', () => {
    const a = textArt('RECEPCE');
    expect(a.width).toBeGreaterThan(3 * a.height);
    expect(a.shapes).toHaveLength(7);
    expect(a.shapes[0]?.rings).toHaveLength(2);
    expect(textArt('REC').width).toBeLessThan(a.width);
    expect(missingChars('Příliš žluťoučký kůň úpěl ďábelské ódy 12 × 3 m²')).toEqual([]);
    expect(missingChars('a漢a')).toEqual(['漢']);
  });
  it('sedm piktogramů je v poli 1000 a má díry', () => {
    for (const k of SYMBOL_KEYS) {
      const a = symbolArt(k);
      expect(Math.max(a.width, a.height)).toBe(1000);
      expect(a.shapes.some((s) => s.rings.length > 1)).toBe(true);
    }
  });
});
