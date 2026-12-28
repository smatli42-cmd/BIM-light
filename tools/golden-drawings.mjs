// Zlaté snímky kresby (návrh nastavení zobrazení, část 5, hlídač 5): každá ukázka × každý půdorys, řez
// a pohled dá stejnou kresbu jako uložený otisk; půdorysy navíc v každém stylu projektu, řezy a pohledy
// v každém stylu jen u vybraných ukázek (kreslení řezů je pomalé). Převod generátorů na položky kresby
// (etapy NZ1–NZ7) nesmí změnit žádný výkres; stejně tak žádný jiný krok nesmí změnit výkres omylem.
//
// Když test spadne:
//  - kresba se změnit NEMĚLA → chyba v kroku, oprav ji;
//  - kresba se změnit MĚLA (nová funkce, nová scéna, úprava ukázky) → zapiš nové otisky příkazem
//      ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings
//    (jen jedna ukázka: přidej -t "<klíč>") a v rozdílu tools/vzory/zlate-snimky/<klíč>.json zkontroluj,
//    že se změnily jen čekané řádky.
// Otisky jsou po ukázkách (jeden soubor na ukázku), aby dvě souběžné sessions nepsaly do jednoho souboru
// (průzkum postupu 4.3).
// Společná část testů tools/golden-drawings*.test.mjs; ukázky jsou po dílech golden-drawings-<k>.test.mjs.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect } from 'vitest';
import { buildSample, drawSection, drawView, SAMPLES, sequentialIds } from '../packages/core/src/index.ts';
import { loadTestKernel } from '../packages/core/src/testing/solid-kernel.ts';
import { samplePart } from '../packages/core/src/testing/sample-part.ts';

export const PARTS = 6;
export const DIR = 'tools/vzory/zlate-snimky/';
export const fileOf = (key) => `${DIR}${key}.json`;
const readPrints = (key) => (existsSync(fileOf(key)) ? JSON.parse(readFileSync(fileOf(key), 'utf8')) : {});
const writePrints = (key, prints) => {
  const sorted = Object.fromEntries(Object.entries(prints).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(fileOf(key), JSON.stringify(sorted, null, 2) + '\n');
};
export const WRITE = process.env.ZLATE_SNIMKY === 'zapis';
/** Ukázky, u kterých se i řezy a pohledy kreslí ve všech stylech (dům a řezy s okny, schodištěm, krovem). */
export const ALL_STYLES_IN_SECTIONS = ['dum', 'rez-okno-dvere', 'schodiste-vykres', 'krov-rez'];

/** Čísla na tisíciny mm (drobné rozdíly výpočtu v plovoucí čárce otisk nemění), −0 jako 0. */
const canon = (_key, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 || 0 : v);

/** Otisk FNV-1a (2 × 32 bitů) – stačí na poznání změny, není to bezpečnostní otisk. */
function print(text) {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x811c9dc5) + a;
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

const stamp = (drawing) => `${drawing.primitives.length}:${print(JSON.stringify(drawing.primitives, canon))}`;

/** Otisky všech kreseb ukázky: půdorysy a řezy tak, jak jsou, a navíc v každém dalším stylu projektu. */
function printsOf(sample) {
  const m = buildSample(sample, sequentialIds());
  const styles = Object.values(m.display.styles);
  const out = {};
  const inSections = ALL_STYLES_IN_SECTIONS.includes(sample.key);
  const add = (what, name, own, draw) => {
    out[`${sample.key} | ${what} ${name}`] = stamp(draw(m));
    for (const st of what === 'půdorys' || inSections ? styles : []) {
      if (st.id === own.styleId) continue;
      const other = { ...own, styleId: st.id, local: {} };
      out[`${sample.key} | ${what} ${name} | styl ${st.name}`] = stamp(draw(other));
    }
  };
  for (const v of Object.values(m.views))
    add('půdorys', v.name, v, (x) =>
      x === m ? drawView(m, v.id) : drawView({ ...m, views: { ...m.views, [v.id]: x } }, v.id),
    );
  for (const s of Object.values(m.sections ?? {}))
    add(s.kind === 'section' ? 'řez' : 'pohled', s.name, s, (x) =>
      x === m ? drawSection(m, s.id) : drawSection({ ...m, sections: { ...m.sections, [s.id]: x } }, s.id),
    );
  return out;
}

// Velká ukázka (dům) se při plné sadě testů kreslí desítky sekund; výchozích 20 s nestačí.
export const SLOW = 180_000;

export const HOW =
  'Když se kresba změnit měla, zapiš otisky: ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings ' +
  '(a zkontroluj rozdíl tools/vzory/zlate-snimky/<klíč>.json).';

// Ukázky s odečtenými otvory se kreslí jako v programu.
await loadTestKernel();

export const goldenPart = (part) => samplePart(SAMPLES, part, PARTS);

/** Porovná otisky ukázky s uloženými (nebo je zapíše). */
export function checkGolden(s) {
  const now = printsOf(s);
  if (WRITE) return writePrints(s.key, now);
  const stored = readPrints(s.key);
  const want = Object.fromEntries(Object.keys(now).map((k) => [k, stored[k] ?? 'chybí otisk']));
  expect(now, HOW).toEqual(want);
  const gone = Object.keys(stored).filter((k) => !(k in now));
  expect(gone, `${HOW} V souboru jsou otisky kreseb, které už neexistují.`).toEqual([]);
}
