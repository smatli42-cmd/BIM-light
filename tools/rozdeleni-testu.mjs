// Rozdělení testů do částí CI podle změřené délky (docs/postup-ci-prepinace.md 4). Vitest dělí soubory naslepo podle
// názvu: nejdelší testy kreslení se sešly v jedné části a ta končila o minuty později než ostatní. Délky souborů
// od 5 s na strojích GitHubu drží tools/delky-testu.json; jen rozdělují práci, zastaralé číslo nic nerozbije.
import { readFileSync } from 'node:fs';
import { BaseSequencer } from 'vitest/node';

/** Obvyklá délka souboru, který v seznamu není (s). */
const BEZNA = 0.5;
/** Načtení a příprava každého souboru (s), v poznámce „Délky testů“ nejsou. */
const PRIPRAVA = 1;

const KORENY = /^.*?\/(?=(?:apps|packages|tools)\/)/;
export const DELKY = JSON.parse(readFileSync(new URL('delky-testu.json', import.meta.url), 'utf8'));

/** Cesta od kořene repa: složka worktree sama může mít v cestě `apps` nebo `tools`, kořen se proto zná předem. */
export const odKorene = (file, root = '') => {
  const f = file.replaceAll('\\', '/');
  const r = root.replaceAll('\\', '/').replace(/\/?$/, '/');
  return f.startsWith(r) ? f.slice(r.length) : f.replace(KORENY, '');
};

export const delka = (file, delky = DELKY) => (delky[file] ?? BEZNA) + PRIPRAVA;

/** Od nejdelšího, stejně dlouhé podle názvu: každá část si rozdělení počítá sama a musí vyjít všem stejně. */
const odNejdelsiho = (delky) => (a, b) => delka(b, delky) - delka(a, delky) || (a < b ? -1 : a > b ? 1 : 0);

/** Rozdělí soubory do `count` částí tak, aby skončily přibližně současně; každý soubor je právě v jedné. */
export function rozdel(files, count, delky = DELKY) {
  const parts = Array.from({ length: count }, () => ({ sum: 0, files: [] }));
  for (const f of [...files].sort(odNejdelsiho(delky))) {
    const least = parts.reduce((a, b) => (b.sum < a.sum ? b : a));
    least.files.push(f);
    least.sum += delka(f, delky);
  }
  return parts;
}

export class PodleDelky extends BaseSequencer {
  path = (spec) => odKorene(spec.moduleId, this.ctx.config.root);

  async shard(specs) {
    const { index, count } = this.ctx.config.shard;
    const mine = new Set(rozdel(specs.map(this.path), count)[index - 1].files);
    return specs.filter((s) => mine.has(this.path(s)));
  }

  /** Dlouhé soubory první, ať na konci nečeká celá část na jeden; zbytek v pořadí Vitestu. */
  async sort(specs) {
    const sorted = await super.sort(specs);
    const long = (s) => DELKY[this.path(s)] ?? 0;
    return sorted.map((s, i) => ({ s, i })).sort((a, b) => long(b.s) - long(a.s) || a.i - b.i).map((x) => x.s); // prettier-ignore
  }
}
