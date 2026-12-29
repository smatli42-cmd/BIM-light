// Odolnost souboru projektu (docs/revize/2026-12-29-ukladani.md): stovky náhodně poškozených variant vzorových souborů
// obou vydání. Čtení nikdy nespadne a useknutý soubor ani soubor s dírou z nul se neotevře. Jeden přepsaný znak uvnitř
// platného JSON se bez kontrolního součtu poznat nedá, návrh je ve zprávě. Náhoda má pevné semínko, běh je opakovatelný.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RELEASES } from '../packages/core/src/index.ts';
import { parseProject, serializeProject } from '../packages/core/src/persistence/project-file.ts';
import { unpack } from './format-vzory.mjs';
import { releaseDir } from './vydani.mjs';

const T = 'základ 35 / poškozený soubor';
const SAMPLES = ['projekt-zakryvani-pudorys.bim.gz', 'projekt-calouneni.bim.gz'];
const TRIES = 60;

const load = (n, file) => unpack(readFileSync(releaseDir(n) + file));

function random(seed) {
  let s = seed;
  return (n) => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((s / 0x7fffffff) * n);
  };
}

/** Část souboru chybí nebo je přepsaná nulami: nedokončený zápis, plný disk, výpadek proudu. */
const BROKEN = {
  'useknutý soubor': (t, int) => t.slice(0, int(t.length - 1)),
  'díra z nul': (t, int) => {
    const [at, n] = [int(t.length - 1), 1 + int(4096)];
    return t.slice(0, at) + '\0'.repeat(Math.min(n, t.length - at)) + t.slice(at + n);
  },
};

/** Obsah je jiný, ale JSON může zůstat platný. */
const CHANGED = {
  'jiný znak': (t, int) => {
    const at = int(t.length);
    return t.slice(0, at) + String.fromCharCode(t.charCodeAt(at) ^ (1 << int(7))) + t.slice(at + 1);
  },
  'chybějící kus': (t, int) => {
    const at = int(t.length);
    return t.slice(0, at) + t.slice(at + 1 + int(4096));
  },
  'zdvojený kus': (t, int) => {
    const at = int(t.length);
    return t.slice(0, at + 1 + int(4096)) + t.slice(at);
  },
};

describe(T, () => {
  for (const { number } of RELEASES)
    for (const file of SAMPLES) {
      const variants = (make) => {
        const [text, int] = [load(number, file), random(number)];
        return Array.from({ length: TRIES }, () => make(text, int));
      };
      for (const [name, make] of Object.entries(BROKEN))
        it(`${T}: vydání ${number}, ${file}, ${name} se nikdy neotevře`, () => {
          expect(variants(make).filter((t) => parseProject(t).ok)).toEqual([]);
        });
      for (const [name, make] of Object.entries(CHANGED))
        it(`${T}: vydání ${number}, ${file}, ${name} se odmítne nebo otevře, čtení nespadne`, () => {
          for (const t of variants(make)) expect(() => parseProject(t)).not.toThrow();
        });
    }

  it(`${T}: všechny vzory vydání se po uložení a novém otevření nezmění`, () => {
    for (const { number } of RELEASES)
      for (const file of readdirSync(releaseDir(number)).filter((f) => f.endsWith('.bim.gz'))) {
        const first = parseProject(load(number, file));
        if (!first.ok) throw new Error(first.error);
        const text = serializeProject(first.model);
        const again = parseProject(text);
        expect(again.ok && again.issues, file).toEqual([]);
        expect(again.ok && serializeProject(again.model) === text, file).toBe(true);
      }
  });
});
