// Výkazy v souborech z vydání (docs/akceptace-po-kontrolach-2026-12-30.md, B1 bod 5): předvolba „bez bouraných“ platí
// jen pro nové výkazy. Uložený výkaz má po otevření stejný filtr, jaký měl, takže i stejná čísla.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadCore } from './format-jadro.mjs';
import { unpack } from './format-vzory.mjs';

const T = 'návrhy 12-30 / B1';
const core = await loadCore();
const filters = (schedules) => Object.fromEntries(Object.entries(schedules).map(([id, d]) => [id, d.filter]));

it.each(['vydani-1', 'vydani-2', 'vydani-3'])(`${T}: projekty z %s mají filtry výkazů, jak byly`, (dir) => {
  const at = new URL(`./vzory/${dir}/`, import.meta.url);
  const files = readdirSync(at).filter((n) => n.endsWith('.bim.gz'));
  expect(files.length).toBeGreaterThan(5);
  for (const name of files) {
    const text = unpack(readFileSync(new URL(name, at)));
    const r = core.parseProject(text);
    expect([name, r.ok]).toEqual([name, true]);
    expect([name, filters(r.model.schedules)]).toEqual([name, filters(JSON.parse(text).schedules)]);
  }
});
