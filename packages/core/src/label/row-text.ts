// Zápis řádku textem s poli v závorkách, stejně jako v razítku výkresu: „{Šířka} × {Hloubka}“
// (docs/navrh-editor-popisek.md, kap. 6). Přijme český název i klíč pole; uloží se klíč.
import type { ScheduleField } from '../schedule/fields.ts';
import { LABEL_TARGET_DEFS, labelField, labelFields } from './fields.ts';
import {
  isClosedShape,
  type LabelPart,
  type LabelRow,
  type LabelShapeKind,
  type LabelTarget,
} from './types.ts';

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
function similarFields(target: LabelTarget, name: string): ScheduleField[] {
  const want = plain(name);
  return labelFields(target)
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
export function findLabelField(target: LabelTarget, name: string): ScheduleField | undefined {
  const all = labelFields(target);
  const want = plain(name);
  const alias = LABEL_TARGET_DEFS[target].aliases?.[want];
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
export function unknownField(target: LabelTarget, name: string): string {
  const near = similarFields(target, name).map((f) => `„${f.label}“`);
  const all = labelFields(target).map((f) => f.label);
  return near.length
    ? `Pole „${name}“ neexistuje. Podobné: ${near.join(', ')}.`
    : `Pole „${name}“ neexistuje. Pole: ${all.join(', ')}.`;
}

/** Části řádku z textu; `unknown` = první neznámé pole. */
export function parseRowText(target: LabelTarget, text: string): { parts: LabelPart[]; unknown?: string } {
  const parts: LabelPart[] = [];
  let last = 0;
  for (const hit of text.matchAll(/\{([^{}]*)\}/g)) {
    const name = hit[1] as string;
    const f = findLabelField(target, name);
    if (!f) return { parts, unknown: name };
    if (hit.index > last) parts.push({ text: text.slice(last, hit.index) });
    parts.push({ field: f.key });
    last = hit.index + hit[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return { parts };
}

/** Řádek zpět jako text s českými názvy („mat.: {Materiál}“). */
export const rowAsText = (target: LabelTarget, row: LabelRow): string =>
  row.parts
    .map((p) =>
      'text' in p
        ? p.text
        : `${p.prefix ?? ''}{${labelField(target, p.field)?.label ?? p.field}}${p.suffix ?? ''}`,
    )
    .join('');

/** Místo řádku, když ho nikdo neřekne: u kolečka a elipsy jde druhý a další pod tvar, jinde do tvaru. */
export const defaultPlace = (kind: LabelShapeKind, index: number): { place?: 'below' } =>
  index > 0 && isClosedShape(kind) && kind !== 'rect' ? { place: 'below' } : {};
