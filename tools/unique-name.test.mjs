// Hlídač nálezu R1207-6 (fronta-nalezu, kontrola typů úprav): volné jméno kopie / nového prvku počítá jedna
// funkce jádra `uniqueName` (model/unique-name.ts); aplikace ani jádro nemají vlastní kopie „freeName“.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function sources(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sources(path));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)) out.push(path);
  }
  return out;
}

describe('fronta-nalezu R1207-6: volné jméno jednou funkcí jádra', () => {
  it('R1207-6: žádná vlastní funkce freeName v aplikaci ani v jádře', () => {
    const own = [...sources('apps/web/src'), ...sources('packages/core/src')].filter((f) =>
      /function freeName\b/.test(readFileSync(f, 'utf8')),
    );
    expect(own).toEqual([]);
  });
});
