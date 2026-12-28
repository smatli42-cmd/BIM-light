// Hlídač pravidla „žádné pevné barvy, mm čar ani šrafy v generátorech“ (základy 11, 32).
// Generátory kresby = každý soubor jádra, který pracuje s primitivy kresby (drawing/primitives), a soubory
// draw*.ts. Vzhled smí brát jen z funkce grafiky (nález 71-1: dřív se hlídaly jen draw*).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = 'packages/core/src';
/** Katalog položek kresby (draw-items.ts) jsou data s továrními hodnotami, ne generátor. */
const NOT_GENERATORS = /\.test\.ts$|^draw-items\.ts$/;
/** Výjimky s důvodem; seznam smí jen ubývat (test níže). Cesty od ROOT. */
const COLOR_ALLOWED = {
  'drawing/svg.ts': 'bílé pozadí exportu SVG',
  'pdf/text.ts': 'bílý obtah (halo) textu v PDF',
  'room-elevation/look.ts': 'barvy klíčového půdorysu a úzkého řezu výkresu místnosti',
  'symbol/library.ts': 'tovární vzhled knihovních značek (data)',
};

function generators(dir = ROOT) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name).replaceAll('\\', '/');
    if (entry.isDirectory()) out.push(...generators(path));
    else if (entry.name.endsWith('.ts') && !NOT_GENERATORS.test(entry.name)) {
      const draws =
        /^draw/.test(entry.name) || /from '[./]*(drawing\/)?primitives\.ts'/.test(readFileSync(path, 'utf8'));
      if (draws) out.push(path);
    }
  }
  return out;
}

const COLOR = /['"]#[0-9a-f]{3,8}['"]|rgba?\(/i;
const inRoot = (file) => file.slice(ROOT.length + 1);

describe('rozhodnuti / základy 11 a 32: generátory nevolí vzhled samy', () => {
  const files = generators();

  it('základ 11: generátory kresby existují (hlídač něco kontroluje)', () => {
    expect(files.length).toBeGreaterThanOrEqual(100);
  });

  it.each(files.filter((f) => !COLOR_ALLOWED[inRoot(f)]))('základ 11: %s neobsahuje pevnou barvu', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(COLOR);
  });

  it('základ 11: výjimky z barev jsou pořád potřeba', () => {
    const stale = Object.keys(COLOR_ALLOWED).filter((f) => !COLOR.test(readFileSync(join(ROOT, f), 'utf8')));
    expect(stale).toEqual([]);
  });

  it.each(files)('základ 32: %s nenastavuje pero ani šrafu číslem napevno', (file) => {
    const src = readFileSync(file, 'utf8');
    expect(src).not.toMatch(/\bpen:\s*\d/);
    expect(src).not.toMatch(/patternId:\s*['"]/);
    expect(src).not.toMatch(/lineWidth|widthMm/);
  });
});
