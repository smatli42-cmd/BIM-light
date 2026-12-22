// Úpravy řádků popisky v okně editoru (docs/maketa-editor-popisek.md, sekce Obsah): řádek = pole a mezi nimi
// místa pro pevný text. Čisté funkce nad daty; do modelu jde vždy celý seznam řádků jedním labelType.update.
import {
  labelFieldGroups,
  type LabelFieldPart,
  type LabelPart,
  type LabelRow,
  type LabelTarget,
} from '@bim-light/core';

/** Řádek po místech: text před prvním polem, za ním, …; textů je o jeden víc než polí. */
export interface RowSlots {
  readonly texts: readonly string[];
  readonly fields: readonly LabelFieldPart[];
}

export function toSlots(row: LabelRow): RowSlots {
  const texts = [''];
  const fields: LabelFieldPart[] = [];
  for (const p of row.parts)
    if ('text' in p) texts[texts.length - 1] += p.text;
    else {
      fields.push(p);
      texts.push('');
    }
  return { texts, fields };
}

const fromSlots = (row: LabelRow, { texts, fields }: RowSlots): LabelRow => ({
  ...row,
  parts: texts.flatMap((text, i): LabelPart[] => {
    const f = fields[i];
    return [...(text ? [{ text }] : []), ...(f ? [f] : [])];
  }),
});

export function withText(row: LabelRow, at: number, text: string): LabelRow {
  const s = toSlots(row);
  return fromSlots(row, { ...s, texts: s.texts.map((t, i) => (i === at ? text : t)) });
}

export function withField(row: LabelRow, at: number, f: LabelFieldPart): LabelRow {
  const s = toSlots(row);
  return fromSlots(row, { ...s, fields: s.fields.map((x, i) => (i === at ? f : x)) });
}

/** Bez pole zmizí i oddělovač vedle něj (před ním, u prvního pole za ním). */
export function withoutField(row: LabelRow, at: number): LabelRow {
  const { texts, fields } = toSlots(row);
  const [before = '', after = ''] = [texts[at], texts[at + 1]];
  const joined = at === 0 ? before : after;
  return fromSlots(row, {
    texts: [...texts.slice(0, at), joined, ...texts.slice(at + 2)],
    fields: fields.filter((_, i) => i !== at),
  });
}

/** Rozměry se oddělí „ × “, ostatní pole mezerou; za napsaný text se pole připojí rovnou. */
export function addField(target: LabelTarget, row: LabelRow, key: string): LabelRow {
  const { texts, fields } = toSlots(row);
  const last = fields[fields.length - 1];
  const sizes = labelFieldGroups(target).find((g) => g.name === 'Rozměry')?.fields ?? [];
  const isSize = (k: string | undefined) => sizes.some((f) => f.key === k);
  const gap = last && !texts[texts.length - 1] ? (isSize(last.field) && isSize(key) ? ' × ' : ' ') : '';
  const parts: LabelPart[] = [...row.parts, ...(gap ? [{ text: gap }] : []), { field: key }];
  return { ...row, parts };
}

export const replaceRow = (rows: readonly LabelRow[], at: number, row: LabelRow): LabelRow[] =>
  rows.map((r, i) => (i === at ? row : r));

/** Přesune řádek na jiné místo. */
export function moveRow<T>(rows: readonly T[], from: number, to: number): T[] {
  const next = rows.filter((_, i) => i !== from);
  const row = rows[from];
  if (row !== undefined) next.splice(to, 0, row);
  return next;
}

/** Řádky jako parametr příkazu: umístění vždy výslovně, ať ho jádro nedoplňuje podle pořadí. */
export const rowsParam = (rows: readonly LabelRow[]) =>
  rows.map((r) => ({
    parts: r.parts,
    place: r.place ?? 'in',
    height: r.height ?? null,
    bold: r.bold ?? null,
    when: r.when ?? null,
  }));
