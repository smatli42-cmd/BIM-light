// Hledání pole podle klíče nebo českého názvu (docs/navrh-editor-popisek.md, kap. 6): společné pro popisky prvků
// a filtr výkazu. Neznámý název nabídne podobná pole.
import type { ScheduleField } from './fields.ts';

const plain = (s: string) =>
  s
    .trim()
    .toLocaleLowerCase('cs')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Počet úprav mezi dvěma slovy (Levenshtein). */
function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row.push(
        Math.min(
          (prev[j] as number) + 1,
          (row[j - 1] as number) + 1,
          (prev[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1),
        ),
      );
    prev = row;
  }
  return prev[b.length] as number;
}

/** Podobná pole k neznámému názvu (nejbližší první, nejvýš tři). */
function similarFields(all: readonly ScheduleField[], name: string): ScheduleField[] {
  const want = plain(name);
  return all
    .map((f) => {
      const names = [plain(f.label), plain(f.key)];
      const near = Math.min(...names.map((n) => editDistance(n, want)));
      return { f, score: names.some((n) => want && (n.includes(want) || want.includes(n))) ? 0 : near };
    })
    .filter((x) => x.score <= Math.max(2, Math.floor(want.length / 3)))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((x) => x.f);
}

/** Pole podle klíče nebo českého názvu (bez ohledu na velikost písmen a diakritiku). */
export function findField(
  all: readonly ScheduleField[],
  name: string,
  aliases?: Readonly<Record<string, string>>,
): ScheduleField | undefined {
  const want = plain(name);
  const alias = aliases?.[want];
  // „Rozměry“ stačí pro „Rozměry š × h × v“, když tak nezačíná víc polí.
  const starts = all.filter((f) => want && plain(f.label).startsWith(`${want} `));
  return (
    all.find((f) => f.key === name.trim()) ??
    all.find((f) => plain(f.label) === want || plain(f.key) === want) ??
    all.find((f) => f.key === alias) ??
    (starts.length === 1 ? starts[0] : undefined)
  );
}

/** Věta k neznámému poli s nabídkou podobných, jinak se seznamem všech. */
export function unknownFieldText(all: readonly ScheduleField[], name: string): string {
  const near = similarFields(all, name).map((f) => `„${f.label}“`);
  return near.length
    ? `Pole „${name}“ neexistuje. Podobné: ${near.join(', ')}.`
    : `Pole „${name}“ neexistuje. Pole: ${all.map((f) => f.label).join(', ')}.`;
}
