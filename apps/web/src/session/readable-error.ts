// Chyba parametrů příkazu česky podle popisu parametru: „params.width: víc než 0“ je pro AI, člověk v panelu má
// číst „Šířka: víc než 0“ (kontrola panelu 2026-12-29). Co přeložit nejde, zůstane beze změny.
import type { JsonSchema } from '@bim-light/core';

/** Popisek z popisu parametru: první část před závorkou, čárkou nebo vysvětlením. */
function labelOf(s: JsonSchema | undefined): string | null {
  const text = s?.description?.split(/[(;:,=]| \[| – /)[0]?.trim() ?? '';
  // Podmínka ani způsob zadání („jen roofTo slope“, „špendlík“) nejsou jméno míry.
  if (!text || /^(jen|špendlík)\b/i.test(text) || text.length > 60 || text === 'mm' || text === 'GlobalId')
    return null;
  return text[0]?.toLocaleUpperCase('cs') + text.slice(1);
}

const alternatives = (s: JsonSchema): readonly JsonSchema[] => [s, ...(s.oneOf ?? []).flatMap(alternatives)];

/** Podoby parametru na cestě „a.b[0].c“ a nejbližší popisek k ní. */
function labelAt(root: JsonSchema, path: string): string | null {
  let at: readonly JsonSchema[] = alternatives(root);
  let label: string | null = null;
  for (const step of path.match(/[^.[\]]+/g) ?? []) {
    const next = at.flatMap((s) => (/^\d+$/.test(step) ? s.items : s.properties?.[step]) ?? []);
    label = next.flatMap(alternatives).map(labelOf).find(Boolean) ?? label;
    at = next.flatMap(alternatives);
  }
  return label;
}

/** Nejvnitřnější důvod: „a: neodpovídá… (nejblíž: a.b: nejméně 0)“ → „a.b: nejméně 0“. */
function cause(problem: string): string {
  const inner = /^[^(]*neodpovídá žádné z povolených podob \(nejblíž: (.*)\)$/.exec(problem);
  return inner?.[1] ? cause(inner[1]) : problem;
}

const PLAIN: readonly (readonly [RegExp, string])[] = [
  [/^víc než (-?[\d.]+)$/, 'musí být víc než $1'],
  [/^(nejméně|nejvýš) (-?\d[\d .]*)$/, 'musí být $1 $2'],
  [/^má být integer, je number$/, 'musí být celé číslo'],
  [/^neodpovídá žádné z povolených podob$/, 'tuto hodnotu nejde použít'],
  [/^(nesmí být prázdné|musí být konečné číslo|hodnoty se nesmí opakovat)$/, '$1'],
];

function translate(problem: string, params: JsonSchema): string | null {
  const m = /^params((?:\.\w+|\[\d+\])+): (.*)$/.exec(cause(problem));
  const rule = m && PLAIN.find(([re]) => re.test(m[2] ?? ''));
  if (!m || !rule) return null;
  const text = (m[2] ?? '').replace(rule[0], rule[1]).replace(/(\d)\.(\d)/g, '$1,$2');
  return `${labelAt(params, m[1] ?? '') ?? 'Hodnota'}: ${text}`;
}

/** Rada pro AI na konci hlášky („– další přidá itemTemplate.setInfo › mounts“) člověku v panelu nic neřekne. */
export const readableNote = (note: string): string =>
  note.replace(/ – [^–]*(?:\w+\.\w+ › \w+|\bmount \{[^}]*\})[^–]*$/, '.');

const PATH = /(^|; )(?!params\.)\w+(?:\.\w+|\[\d+\])+: (\S)/g;

/** Hláška pro uživatele. */
export function readableError(message: string, params: JsonSchema | undefined): string {
  return readableNote(translated(message, params)).replace(
    PATH,
    (_, sep: string, first: string) => sep + first.toLocaleUpperCase('cs'),
  );
}

function translated(message: string, params: JsonSchema | undefined): string {
  if (!params) return message;
  // Příkaz sám začíná hlášku jménem parametru („name: typ potřebuje název“): jméno je pro AI.
  const own = /^(\w+): (\S.*)$/s.exec(message);
  if (own?.[1] && own[2] && params.properties?.[own[1]])
    return own[2][0]?.toLocaleUpperCase('cs') + own[2].slice(1);
  if (!message.startsWith('params.')) return message;
  const parts = /neodpovídá/.test(message) ? [message] : message.split('; ');
  const out = parts.map((x) => translate(x, params));
  return out.every((x) => x !== null) ? [...new Set(out)].join('; ') : message;
}
