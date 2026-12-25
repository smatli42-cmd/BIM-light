// Hlídač funkcí v rozhraní (docs/kontrola-menu.md): seznam příkazů, které jde spustit z rozhraní, je v
// tools/ui-prikazy.json. Když předělání panelu některý ztratí, test tools/ui-prikazy.test.mjs v CI spadne.
// Úmyslná změna: obnov seznam příkazem níže; ubude-li řádek, patří do zprávy commitu „Rozhraní: <důvod>“
// (hlídá tools/hlidac-zmen.mjs).
// Obnovit: node tools/ui-prikazy.mjs --obnovit     Zkontrolovat: node tools/ui-prikazy.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { calledCommands } from './ui-volani.mjs';

export const LIST_FILE = 'tools/ui-prikazy.json';
const REFRESH = 'node tools/ui-prikazy.mjs --obnovit';

/** Zápisové příkazy z popisu registru. Dotazy se nehlídají: jejich ubytí funkci z nabídky nebere. */
export const writeCommands = (tools) => new Set(tools.filter((t) => !t.readOnly).map((t) => t.name));

/** Seřazený seznam příkazů, které rozhraní umí spustit. */
export const currentList = (root, tools) => [...calledCommands(root, writeCommands(tools)).keys()].sort();

export const savedList = (root) => JSON.parse(readFileSync(join(root, LIST_FILE), 'utf8'));

/** Rozdíl uloženého a dnešního seznamu jako hlášky; prázdné = v pořádku. */
export function listProblems(saved, now) {
  const has = new Set(now);
  const had = new Set(saved);
  const lost = saved.filter((n) => !has.has(n));
  const fresh = now.filter((n) => !had.has(n));
  const out = [];
  if (lost.length)
    out.push(
      `Z rozhraní zmizely příkazy: ${lost.join(', ')}. Vrať je na logické místo; je-li to úmysl, spusť ` +
        `„${REFRESH}“ a do zprávy commitu napiš řádek „Rozhraní: <důvod>“.`,
    );
  if (fresh.length) out.push(`Rozhraní nově volá: ${fresh.join(', ')}. Doplň je do seznamu: „${REFRESH}“.`);
  return out;
}

async function main(root, refresh) {
  await import('./vzory/ts-hooks.mjs');
  const { createCoreRegistry } = await import('../packages/core/src/index.ts');
  const now = currentList(root, createCoreRegistry().toolDescriptions());
  if (refresh) {
    writeFileSync(join(root, LIST_FILE), JSON.stringify(now, null, 2) + '\n');
    console.log(`${LIST_FILE}: ${now.length} příkazů.`);
    return 0;
  }
  const found = listProblems(savedList(root), now);
  for (const p of found) console.error(p);
  return found.length ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  process.exitCode = await main(process.cwd(), process.argv.includes('--obnovit'));
