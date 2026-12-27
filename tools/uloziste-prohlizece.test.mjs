// Pracovní verze a vývojová verze mají jednu doménu, a tím i společné úložiště prohlížeče
// (docs/postup-ci-prepinace.md 8). Nové úložiště smí vzniknout jen v souborech níže a jen se jménem přes
// `storageName` / `channelStore` (apps/web/src/platform/channel.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = 'apps/web/src';
const T = 'postup-ci-prepinace 8 / oddělené úložiště';
/** Všechno, co stránky jedné domény sdílejí. */
const SHARED =
  /\b(indexedDB|localStorage|sessionStorage|BroadcastChannel|SharedWorker|serviceWorker|cookieStore)\b|navigator\.locks|\bdocument\.cookie\b|\bcaches\.|\bstorage\.getDirectory\b/;
const ALLOWED = ['idb.ts', 'images-idb.ts', 'project-locks.ts', 'stored.ts'].map((f) => `platform/${f}`);

const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const files = readdirSync(SRC, { recursive: true })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f));
const read = (f) => code(readFileSync(join(SRC, f), 'utf8'));

describe(T, () => {
  it(`${T}: na společné úložiště domény sahá jen platforma, vždy přes jméno podle kanálu`, () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((f) => SHARED.test(read(f))).sort()).toEqual(ALLOWED);
    for (const f of ALLOWED) expect(read(f), f).toMatch(/\b(storageName|channelStore)\(/);
  });

  it(`${T}: databáze a zámky nemají jméno napsané mimo storageName`, () => {
    const bare = ALLOWED.filter((f) =>
      /['"`]bim-light-/.test(read(f).replace(/storageName\((['"`]).*?\1\)/g, '')),
    );
    expect(bare).toEqual([]);
    for (const f of ALLOWED.filter((x) => /indexedDB\.open\(/.test(read(x))))
      expect(read(f).match(/indexedDB\.open\((\w+)/)?.[1], f).toMatch(/^DB(_NAME)?$/);
  });
});
