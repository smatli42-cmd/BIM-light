// Jména ve vzorcích (navrh-p2b-sablony 4.1, 5.1–5.2): míry smí být česky, bez mezer; vyhrazená slova;
// návrh podobného jména u překlepu („myslel jste „šířka“?“).

/** Jméno míry / vztahu: písmeno nebo podtržítko, pak písmena (i česká), číslice, podtržítka. */
export const NAME_PATTERN = /^[\p{L}_][\p{L}\p{N}_]*$/u;

/** Funkce jazyka (malými písmeny; zápis velkými `IF`, `MIN` platí také). */
export const FUNCTION_NAMES = [
  'if',
  'min',
  'max',
  'clamp',
  'round',
  'floor',
  'ceil',
  'roundto',
  'abs',
  'sqrt',
  'sin',
  'cos',
  'tan',
  'atan',
] as const;

/** Logické spojky česky i anglicky (navrh 5.1); `a` je spojka jen mezi dvěma výrazy. */
export const AND_WORDS = ['a', 'and'];
export const OR_WORDS = ['nebo', 'or'];
export const NOT_WORDS = ['ne', 'not'];

/** Proměnné kopií dílu s `repeat` (navrh 5.1): pořadí kopie a počet kopií. */
export const REPEAT_NAMES = ['i', 'n'];

/** Slova, která nesmí být jménem míry ani vztahu (bez ohledu na velikost písmen). Krátké `a` vyhrazené
 *  není: spojkou je jen mezi dvěma výrazy, jinde je to jméno (`a = b + 1`, navrh 10 PS1). */
export const RESERVED_WORDS: ReadonlySet<string> = new Set([
  ...FUNCTION_NAMES,
  'pi',
  'and',
  ...OR_WORDS,
  ...NOT_WORDS,
  ...REPEAT_NAMES,
]);

/** Česká chyba jména míry / vztahu, nebo `undefined`, když je jméno v pořádku. */
export function nameProblem(name: string): string | undefined {
  if (!name) return 'jméno nesmí být prázdné';
  if (/\s/u.test(name)) return `jméno „${name}“ nesmí obsahovat mezeru (použijte podtržítko)`;
  if (!NAME_PATTERN.test(name)) {
    return `jméno „${name}“ smí mít jen písmena, číslice a podtržítko a nesmí začínat číslicí`;
  }
  if (RESERVED_WORDS.has(name.toLowerCase())) return `jméno „${name}“ je vyhrazené slovo jazyka vzorců`;
  return undefined;
}

/** Jméno do vzorců z názvu míry: „Odsazení (nohy)“ → „odsazení_nohy“, „2. police“ → „m_2_police“; obsazené
 * dostane číslo. */
export function nameFromLabel(label: string, used: Iterable<string>): string {
  const words = label.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const plainName = words.join('_');
  const base = nameProblem(plainName) ? `m_${plainName}`.replace(/_$/, '') : plainName;
  const taken = new Set(used);
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base}_${n}`;
  return name;
}

/** Bez diakritiky a malými písmeny – „Šířka“ ≈ „sirka“. */
function plain(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Editační vzdálenost (Levenshtein = počet vložení / smazání / záměn znaků). */
function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost));
    }
    prev = row;
  }
  return prev[b.length] ?? 0;
}

/** Nejpodobnější známé jméno k překlepu, nebo `undefined`, když žádné není dost blízko. */
export function similarName(wrong: string, known: Iterable<string>): string | undefined {
  const w = plain(wrong);
  const limit = Math.max(1, Math.floor(w.length / 3));
  let best: string | undefined;
  let bestD = Infinity;
  for (const name of known) {
    const d = distance(w, plain(name));
    if (d < bestD && d <= limit) {
      best = name;
      bestD = d;
    }
  }
  return best;
}

/** „ – myslel jste „šířka“?“ nebo prázdný text. */
export function didYouMean(wrong: string, known: Iterable<string>): string {
  const s = similarName(wrong, known);
  return s === undefined ? '' : ` – myslel jste „${s}“?`;
}
