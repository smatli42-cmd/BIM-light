// Šířky znaků písem pro tabulky výkazů (packages/core/src/table-style/font-widths.ts). Spouští se ručně na počítači
// s Windows, když přibude písmo: node tools/sirky-pisem.mjs <cesta k isocpeur.ttf>. Čte jen šířky, písma nekopíruje.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseTrueType } from '../packages/core/src/pdf/font/truetype.ts';

const WIN = 'C:/Windows/Fonts/';
const OUT = new URL('../packages/core/src/table-style/font-widths.ts', import.meta.url);
/** Obtah tučného písma bez vlastního řezu zvětší i číslice, písmo je o to menší (pdf/text.ts). */
const FAKE_BOLD = 1 / 56;
const UNIT = 500;

const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const CHARS = `${ascii}\u00a0ÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýžÄÖÜäöüßĹĽŔÔĺľŕôŁłØø²³¹°±×÷·–—…„“”‚‘’§µ½¼€‰≤≥`;

/** Rodina → soubory řezů: obyčejný, tučný, kurzíva, tučná kurzíva. */
const FAMILIES = {
  arial: ['arial', 'arialbd', 'ariali', 'arialbi'],
  'arial narrow': ['ARIALN', 'ARIALNB', 'ARIALNI', 'ARIALNBI'],
  calibri: ['calibri', 'calibrib', 'calibrii', 'calibriz'],
  consolas: ['consola', 'consolab', 'consolai', 'consolaz'],
  georgia: ['georgia', 'georgiab', 'georgiai', 'georgiaz'],
  'segoe ui': ['segoeui', 'segoeuib', 'segoeuii', 'segoeuiz'],
  tahoma: ['tahoma', 'tahomabd', 'tahoma', 'tahomabd'],
  'times new roman': ['times', 'timesbd', 'timesi', 'timesbi'],
  'trebuchet ms': ['trebuc', 'trebucbd', 'trebucit', 'trebucbi'],
  verdana: ['verdana', 'verdanab', 'verdanai', 'verdanaz'],
};

/** Písmo a výška jeho číslic k velikosti (stejně ji měří PDF i obrazovka). */
function load(path) {
  const type = parseTrueType(new Uint8Array(readFileSync(path)));
  return { type, capRatio: type.outline(type.glyph(0x30)).getInt16(8) / type.unitsPerEm };
}
const arial = load(`${WIN}arial.ttf`);
const widthIn = (f, c, cap) => {
  const g = f.type.glyph(c.codePointAt(0));
  return g ? f.type.advance(g) / f.type.unitsPerEm / cap : null;
};

/** Šířky znaků v násobcích výšky číslic; znak, který písmo nemá, nahradí prohlížeč jiným – počítá se s Arialem. */
const row = (f, cap = f.capRatio) =>
  [...CHARS]
    .map((c) => Math.round((widthIn(f, c, cap) ?? widthIn(arial, c, arial.capRatio) ?? 1.2) * UNIT))
    .map((v) => v.toString(36).padStart(2, '0'))
    .join('');

const plain = (path) => {
  const f = load(path);
  const bold = row(f, f.capRatio + FAKE_BOLD);
  return [row(f), bold, row(f), bold];
};

const rows = {
  osifont: plain(new URL('../apps/web/src/assets/fonts/osifont.ttf', import.meta.url)),
  isocpeur: plain(process.argv[2]),
  ...Object.fromEntries(
    Object.entries(FAMILIES).map(([k, files]) => [k, files.map((f) => row(load(`${WIN}${f}.ttf`)))]),
  ),
};

const quote = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace('\u00a0', '\\u00a0')}'`;
const body = Object.entries(rows)
  .map(
    ([k, cuts]) => `  ${/\W/.test(k) ? quote(k) : k}: [\n${cuts.map((c) => `    '${c}',`).join('\n')}\n  ],`,
  )
  .join('\n');
writeFileSync(
  OUT,
  `// Šířky znaků písem podle výšky číslic. Vytvořil je tools/sirky-pisem.mjs, ručně se neupravují.

/** Znaky v pořadí, ve kterém mají šířky. */
export const WIDTH_CHARS =
  ${quote(CHARS)};

/** Kolik dílků má výška číslice. */
export const WIDTH_UNIT = ${UNIT};

/** Rodina malými písmeny → řez obyčejný, tučný, kurzíva, tučná kurzíva; na znak dvě číslice v soustavě 36. */
export const FONT_WIDTHS: Readonly<Record<string, readonly [string, string, string, string]>> = {
${body}
};
`,
);
