// Dialog „Co se změní“ (maketa docs/maketa-moje-atypy.md bod 8, A5b-2): co aktualizace kopie z knihovny
// změní – kusy (šířka, čela a přihrádky, nové a ubývající), spotřebiče a celková šířka (varování „zkontroluj
// místo u stěny“). Kusy se párují podle názvu a obsahu (pair.ts, samotný atyp vždy sám se sebou). `changed` = indexy kusů
// náhledu položky (atypEntryPreview), které ve výkresu nemají stejný protějšek – náhled je obarví.
import { cabinetBox } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { fingerprint } from '../standards/fingerprint.ts';
import { linkOf } from './link-state.ts';
import { assemblyPackage, atypKindOf, atypPackage } from './pack.ts';
import { pairPieces } from './pair.ts';
import { atypEntryPreview, type PreviewPiece } from './preview.ts';
import { entryPieces, summarizeAtypEntry } from './summary.ts';
import type { AtypEntry } from './types.ts';

export interface AtypChange {
  /** edit = změněný kus, add = nový kus / spotřebič, remove = ubude, warn = změna šířky celku. */
  readonly kind: 'edit' | 'add' | 'remove' | 'warn';
  readonly text: string;
}

export interface AtypDiff {
  readonly from: number;
  readonly to: number;
  readonly changes: readonly AtypChange[];
  readonly changed: readonly number[];
  /** Šířka celku ve výkresu a v knihovně (mm). */
  readonly width: { readonly from: number; readonly to: number };
  /** Co aktualizace ponechá (řádek „Zůstane: …“). */
  readonly keeps: string;
}

export const ATYP_UPDATE_KEEPS = 'poloha, natočení, podlaží, popisek, stav a varianta';

const mm = (n: number) => Math.round(n).toLocaleString('cs-CZ');

/** Kopie ve výkresu jako položka (stejný tvar jako v knihovně, aby šla porovnat). */
export function copyAsEntry(m: Model, id: Id): AtypEntry {
  const link = linkOf(m, id) ?? fail('invalid-params', `Prvek ${id} nemá odkaz na knihovnu`);
  const c = m.cabinets[id];
  const kind = c ? atypKindOf(c) : 'assembly';
  const pkg = c ? atypPackage(m, id) : assemblyPackage(m, id);
  const meta = { id: link.itemId, name: link.name, category: '', savedAt: '', version: link.version };
  return { ...meta, kind, package: pkg };
}

/** Části kusu, které se porovnávají zvlášť, aby okno řeklo, co se změnilo (fronta N1-3). */
function pieceParts(c: Cabinet): readonly (readonly [string, string])[] {
  const { plinth, plinthStyle, legs, ...corpus } = c.corpus ?? ({} as NonNullable<Cabinet['corpus']>);
  return [
    ['jiný sokl', fingerprint([plinth, plinthStyle])],
    ['jiné nožky', fingerprint([legs])],
    ['jiná čela nebo přihrádky', fingerprint([c.spaces, c.fronts, c.sliding])],
    ['jiný korpus', fingerprint([corpus, c.table, c.boards.length, c.kind])],
  ];
}

/** Popis rozdílů dvou kusů stejné šířky; prázdný = beze změny. */
function partChanges(now: Cabinet, lib: Cabinet): string {
  const was = new Map(pieceParts(now));
  return pieceParts(lib)
    .flatMap(([label, sig]) => (was.get(label) === sig ? [] : [label]))
    .join(', ');
}
const previewSig = (p: PreviewPiece) =>
  fingerprint(
    [p.x, p.y, p.z, p.w, p.d, p.h, p.spaces, p.bars].map((x) => (typeof x === 'number' ? Math.round(x) : x)),
  );

function pieceChanges(now: Cabinet[], lib: Cabinet[]): AtypChange[] {
  const out: AtypChange[] = [];
  const single = now.length === 1 && lib.length === 1;
  const pairs = pairPieces(now, lib);
  const pair = (c: Cabinet) => (single ? now[0] : pairs.get(c));
  for (const c of lib) {
    const o = pair(c);
    if (!o) {
      out.push({ kind: 'add', text: `Nový kus: ${c.name}` });
      continue;
    }
    const [w0, w1] = [cabinetBox(o).dx, cabinetBox(c).dx];
    if (Math.round(w0) !== Math.round(w1))
      out.push({ kind: 'edit', text: `${c.name} ${mm(w0)} → ${mm(w1)} mm` });
    else if (partChanges(o, c)) out.push({ kind: 'edit', text: `${c.name}: ${partChanges(o, c)}` });
  }
  const kept = new Set(pairs.values());
  if (!single)
    for (const o of now) if (!kept.has(o)) out.push({ kind: 'remove', text: `Ubude kus: ${o.name}` });
  return out;
}

function applianceChanges(now: readonly string[], lib: readonly string[]): AtypChange[] {
  const rest = [...now];
  const out: AtypChange[] = [];
  for (const a of lib) {
    const i = rest.indexOf(a);
    if (i >= 0) rest.splice(i, 1);
    else out.push({ kind: 'add', text: `Nový spotřebič: ${a}` });
  }
  return [...out, ...rest.map((a): AtypChange => ({ kind: 'remove', text: `Ubude spotřebič: ${a}` }))];
}

/** Co změní aktualizace kopie `id` na položku `entry`. */
export function atypDiff(m: Model, id: Id, entry: AtypEntry): AtypDiff {
  const now = copyAsEntry(m, id);
  if (now.kind !== entry.kind)
    fail('invalid-params', `Položka „${entry.name}“ je jiného druhu než prvek ${id}`);
  const [a, b] = [summarizeAtypEntry(now), summarizeAtypEntry(entry)];
  const changes = [
    ...pieceChanges(entryPieces(now), entryPieces(entry)),
    ...applianceChanges(a.appliances, b.appliances),
  ];
  const what = entry.kind === 'assembly' ? 'sestavy' : 'kusu';
  if (a.size.width !== b.size.width)
    changes.push({
      kind: 'warn',
      text: `Šířka ${what} ${mm(a.size.width)} → ${mm(b.size.width)} mm – zkontroluj místo u stěny`,
    });
  const have = new Set(atypEntryPreview(now).map(previewSig));
  const changed = atypEntryPreview(entry).flatMap((p, i) => (have.has(previewSig(p)) ? [] : [i]));
  return {
    from: now.version,
    to: entry.version,
    changes,
    changed,
    width: { from: a.size.width, to: b.size.width },
    keeps: ATYP_UPDATE_KEEPS,
  };
}
