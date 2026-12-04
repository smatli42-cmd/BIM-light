// Skutečné soubory starých verzí (revize 03-1, 03-3). Soubory ve `vzory/` uložil tehdejší program: jádro
// z posledního commitu dané verze schématu, `fixture()` + `room()` (místnost ze 4 stěn), `serializeProject`.
// Postup výroby je v docs/STAV-ukladani-migrace.md. Soubory se nikdy nepřepisují, jen přidávají.
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../model/types.ts';
import { PROJECT_MIGRATIONS } from './migrations.ts';
import { parseProject } from './project-file.ts';
import v1 from './vzory/projekt-v1.json?raw';
import v13 from './vzory/projekt-v13.json?raw';
import v16 from './vzory/projekt-v16.json?raw';
import v34 from './vzory/projekt-v34.json?raw';
import v37 from './vzory/projekt-v37.json?raw';
import v62 from './vzory/projekt-v62.json?raw';
import printsText from './vzory/otisky-migraci.json?raw';

/**
 * Otisky kroků migrace na vzorových souborech (revize 03-3). Pravidlo: starý krok migrace musí dávat pořád
 * stejný výsledek. Nesedí-li otisk, změnila se knihovna nebo pomocná funkce, kterou krok volá: tehdejší
 * hodnoty se zapíšou přímo do souboru migrace (vzor slab/migrate-v16-data.ts), otisk se nepřepisuje.
 * Nový krok migrace = doplnit jeho otisky do vzory/otisky-migraci.json (test je vypíše v „missing“).
 */
const MIGRATION_PRINTS = JSON.parse(printsText) as Readonly<Record<string, string>>;

const FILES: readonly (readonly [number, string])[] = [
  [1, v1],
  [13, v13],
  [16, v16],
  [34, v34],
  [37, v37],
  [62, v62],
];

/** Otisk dat (FNV-1a 32 bitů nad JSON textem, šestnáctkově). */
function print(data: unknown): string {
  let h = 0x811c9dc5;
  for (const ch of JSON.stringify(data)) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Otisky po každém kroku migrace od verze souboru po dnešní. */
function stepPrints(from: number, text: string): Record<string, string> {
  const { format: _f, ...body } = JSON.parse(text) as Record<string, unknown>;
  let data: Record<string, unknown> = body;
  const out: Record<string, string> = {};
  for (let v = from; v < SCHEMA_VERSION; v++) {
    const step = PROJECT_MIGRATIONS[v];
    if (!step) throw new Error(`chybí krok ${v}`);
    data = { ...step(data), schemaVersion: v + 1 };
    out[`v${from}: ${v} → ${v + 1}`] = print(data);
  }
  return out;
}

describe('revize 03-1: soubory uložené starými verzemi programu se otevřou', () => {
  for (const [version, text] of FILES)
    it(`revize 03-1: soubor verze ${version} projde migracemi bez porušení celistvosti`, () => {
      const r = parseProject(text);
      if (!r.ok) throw new Error(r.error);
      expect(r.migratedFrom).toBe(version);
      expect(r.model.schemaVersion).toBe(SCHEMA_VERSION);
      expect(r.issues.filter((i) => i.severity === 'error')).toEqual([]);
      expect(Object.values(r.model.elements).filter((e) => e.category === 'wall')).toHaveLength(4);
    });
});

describe('revize 03-3: starý krok migrace dává pořád stejný výsledek', () => {
  it('revize 03-3: otisky kroků na vzorových souborech sedí s vzory/otisky-migraci.json', () => {
    const now = Object.assign({}, ...FILES.map(([v, text]) => stepPrints(v, text))) as Record<string, string>;
    const changed = Object.keys(MIGRATION_PRINTS).filter((k) => now[k] !== MIGRATION_PRINTS[k]);
    const missing = Object.keys(now)
      .filter((k) => !(k in MIGRATION_PRINTS))
      .map((k) => `${k}: ${now[k]}`);
    expect({ changed: changed.map((k) => `${k}: ${now[k]}`), missing }).toEqual({ changed: [], missing: [] });
  });
});
