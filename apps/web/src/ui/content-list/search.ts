// Hledání v seznamech Obsahu (navrh-obsah 2.2, Archicad Navigátor): bez háčků, všechna slova, i podle kusu, místnosti
// a čísla výkresu. Sbalené skupiny se při hledání otevřou, uložené sbalení se nemění.
import { allFurnitureFacts, modelMemo, pieceScope, type Id, type Model } from '@bim-light/core';
import type { ListGroup, ListItem } from './types.ts';

/** Malá písmena bez háčků a čárek; délka zůstává (zvýraznění podle pozice). */
export const fold = (t: string): string =>
  [...t].map((c) => (c.normalize('NFD')[0] ?? c).toLowerCase()).join('');

export const wordsOf = (q: string): string[] => fold(q).split(/\s+/).filter(Boolean);

/** Místnosti kusů podle výkresu kusu; počítá se až při prvním hledání. */
const pieceRooms = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, string> => {
    const facts = new Map(allFurnitureFacts(m).map((f) => [f.id, f.room]));
    return new Map(
      Object.values(m.pieceDrawings).map((d) => {
        const ids = [d.targetId, ...pieceScope(m, { drawingId: d.id })];
        return [d.id, [...new Set(ids.map((id) => facts.get(id) ?? '').filter(Boolean))].join(' ')];
      }),
    );
  },
);

const textOf = (m: Model, x: ListItem, group: string): string =>
  fold(
    [
      x.full,
      x.name,
      x.mark ?? '',
      x.words ?? '',
      group,
      x.piece ? `${x.piece.name} ${pieceRooms(m).get(x.piece.drawingId) ?? ''}` : '',
      ...(x.view ? [x.view.folder, x.view.room ?? '', ...x.view.sheets.map((s) => s.label)] : []),
    ].join(' '),
  );

/** Řádky, které odpovídají hledání, ve svých skupinách; prázdné skupiny zmizí. */
export function searchGroups(m: Model, groups: readonly ListGroup[], q: string): ListGroup[] {
  const words = wordsOf(q);
  const hit = (group: string) => (x: ListItem) => {
    const text = textOf(m, x, group);
    return words.every((w) => text.includes(w));
  };
  return groups.flatMap((g) => {
    const items = words.length ? g.items.filter(hit(g.title)) : g.items;
    const subs = g.groups && searchGroups(m, g.groups, q);
    const some = items.length || subs?.length || (g.keep && !words.length);
    return some ? [{ ...g, items, ...(subs && { groups: subs }) }] : [];
  });
}

/** Text rozdělený na úseky; `hit` = hledané slovo. */
export function marked(text: string, q: string): { readonly text: string; readonly hit: boolean }[] {
  const chars = [...text];
  const flat = fold(text);
  const on = chars.map(() => false);
  for (const w of wordsOf(q))
    for (let i = flat.indexOf(w); i >= 0; i = flat.indexOf(w, i + 1)) on.fill(true, i, i + w.length);
  const out: { text: string; hit: boolean }[] = [];
  chars.forEach((c, i) => {
    const last = out.at(-1);
    if (last && last.hit === on[i]) last.text += c;
    else out.push({ text: c, hit: on[i] === true });
  });
  return out;
}
