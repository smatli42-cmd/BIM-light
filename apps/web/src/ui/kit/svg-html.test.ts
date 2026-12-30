// Brána obrázků z textu (bezpečnost 2026-12-30): kresba projde beze změny, skript a odkaz ven ne.
import { afterEach, expect, it, vi } from 'vitest';
import { text } from '../field-picture/drawing.ts';
import { picture } from '../window-picture/base.ts';
import { esc, isSafeSvg, svgHtml } from './svg-html.ts';

const B = 'bezpečnost 2026-12-30';
afterEach(() => vi.restoreAllMocks());

it.each([
  '<svg viewBox="0 0 34 34" aria-hidden="true"><clipPath id="a"><rect x="3"/></clipPath><path clip-path="url(#a)" d="M0 0L1 1Z"/></svg>',
  '<text x="1" data-d="k">Zeď &lt;nová&gt; &amp; 5" onload="ne</text>',
  '<image href="data:image/png;base64,AAAA" width="1"/>',
  '<path style="fill:url(#h1);stroke:none" d="M0 0"/>',
  '',
])(`${B}: kresba projde: %s`, (svg) => {
  expect(svgHtml(svg)).toEqual({ __html: svg });
});

it.each([
  '<img src="x">',
  '<script>1</script>',
  '<svg onload="x"></svg>',
  '<path fill="red" onclick="x"/>',
  '<path fill="red"/><foreignObject><b>x</b></foreignObject>',
  '<image href="https://cizi.test/x.png"/>',
  '<image xlink:href="javascript:x"/>',
  '<path style="fill:url(https://cizi.test/x)"/>',
  '<path style="fill:u\\72l(https://cizi.test/x)"/>',
  '<path style="fill:&#117;rl(https://cizi.test/x)"/>',
  '<a href="#x"><path d="M0 0"/></a>',
  '<animate attributeName="x"/>',
  "<path d='M0 0' onload='x'/>",
  '<path onload=x />',
  '<path d="M0 0"/onload="x">',
  '<style>@import "x"</style>',
  '<path fill="red" <img src=x>',
  '<!-- x --><path d="M0"/>',
])(`${B}: podezřelý obrázek se vynechá: %s`, (svg) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(isSafeSvg(svg)).toBe(false);
  expect(svgHtml(svg)).toEqual({ __html: '' });
});

it(`${B}: dlouhý nesmysl nezdrží stránku`, () => {
  const t = performance.now();
  expect(isSafeSvg(`<path ${'a="1" '.repeat(20_000)}`)).toBe(false);
  expect(isSafeSvg('<'.repeat(100_000))).toBe(false);
  expect(performance.now() - t).toBeLessThan(2000);
});

it(`${B}: název s uvozovkou, závorkou a & obrázek nezruší a dvojí ošetření nevadí`, () => {
  const name = '5" trubka <DN 125> & koleno';
  const svg = picture(10, 10, text([1, 1], name), { label: esc(name) });
  expect(isSafeSvg(svg)).toBe(true);
  expect(svg.match(/5&quot; trubka &lt;DN 125&gt; &amp; koleno/g)).toHaveLength(2);
});
