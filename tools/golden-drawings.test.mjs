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
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSample, drawSection, drawView, SAMPLES, sequentialIds } from '../packages/core/src/index.ts';
import { loadTestKernel } from '../packages/core/src/testing/solid-kernel.ts';

const DIR = 'tools/vzory/zlate-snimky/';
const fileOf = (key) => `${DIR}${key}.json`;
const readPrints = (key) => (existsSync(fileOf(key)) ? JSON.parse(readFileSync(fileOf(key), 'utf8')) : {});
const writePrints = (key, prints) => {
  const sorted = Object.fromEntries(Object.entries(prints).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(fileOf(key), JSON.stringify(sorted, null, 2) + '\n');
};
const WRITE = process.env.ZLATE_SNIMKY === 'zapis';
/** Ukázky, u kterých se i řezy a pohledy kreslí ve všech stylech (dům a řezy s okny, schodištěm, krovem). */
const ALL_STYLES_IN_SECTIONS = ['dum', 'rez-okno-dvere', 'schodiste-vykres', 'krov-rez'];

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
const SLOW = 180_000;

const HOW =
  'Když se kresba změnit měla, zapiš otisky: ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings ' +
  '(a zkontroluj rozdíl tools/vzory/zlate-snimky/<klíč>.json).';

// Ukázky s odečtenými otvory se kreslí jako v programu.
await loadTestKernel();

describe('návrh nastavení zobrazení 5 / hlídač 5: zlaté snímky kresby ukázek', () => {
  it('zlaté snímky: ukázky s řezy ve všech stylech existují', () => {
    const keys = SAMPLES.map((s) => s.key);
    expect(ALL_STYLES_IN_SECTIONS.filter((k) => !keys.includes(k))).toEqual([]);
  });

  for (const s of SAMPLES)
    it(
      `zlaté snímky: ukázka „${s.key}“ se kreslí stejně jako uložený otisk`,
      () => {
        const now = printsOf(s);
        if (WRITE) return writePrints(s.key, now);
        const stored = readPrints(s.key);
        const want = Object.fromEntries(Object.keys(now).map((k) => [k, stored[k] ?? 'chybí otisk']));
        expect(now, HOW).toEqual(want);
        const gone = Object.keys(stored).filter((k) => !(k in now));
        expect(gone, `${HOW} V souboru jsou otisky kreseb, které už neexistují.`).toEqual([]);
      },
      SLOW,
    );

  it('zlaté snímky: nejsou soubory otisků ukázek, které už neexistují', () => {
    const keys = new Set(SAMPLES.map((s) => s.key));
    const orphans = readdirSync(DIR)
      .map((f) => f.replace(/\.json$/, ''))
      .filter((k) => !keys.has(k));
    if (WRITE) return orphans.forEach((k) => rmSync(fileOf(k)));
    expect(orphans, HOW).toEqual([]);
  });
});
