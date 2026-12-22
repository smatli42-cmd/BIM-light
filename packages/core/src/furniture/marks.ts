// Označení nábytku (I1c, STAV-interier I1c 1–3): skříň na míru = atyp A01, A02… (navrh-vykres-interieru 4.4,
// česká praxe interiérů), volný předmět N01, N02… (vlastní řada; typ předmětu má dál značku typu Ž1, S1).
// Číslo se přidělí při vložení (nejmenší volné v řadě) a uloží se u kusu. Kopie předmětu dostane nové; stejné
// skříně mají označení společné (Revit Type Mark, type-marks.ts). Kus bez uloženého označení dostane číslo
// podle pořadí přidání.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

export type PieceKind = 'cabinet' | 'item';
export const PIECE_KINDS: readonly PieceKind[] = ['cabinet', 'item'];
export const MARK_PREFIX: Readonly<Record<PieceKind, string>> = { cabinet: 'A', item: 'N' };

export const formatMark = (kind: PieceKind, n: number): string =>
  `${MARK_PREFIX[kind]}${String(n).padStart(2, '0')}`;

/** Kus nábytku: skříň nebo předmět s uloženým označením ('' = zatím žádné). */
export interface FurniturePiece {
  readonly id: Id;
  readonly kind: PieceKind;
  readonly mark: string;
  readonly storeyId: Id;
}

/** Všechny kusy nábytku (předměty jen druhu nábytek – doplňky a zařizovací předměty mají vlastní výkazy). */
export function furniturePieces(m: Model): FurniturePiece[] {
  // Společný díl sestavy (A5c) má označení sestavy A10.S1, které mu dá krok po příkazu – z řady atypů nebere.
  const cabs = Object.values(m.cabinets ?? {})
    .filter((c) => !c.shared || c.mark)
    .map((c): FurniturePiece => ({
      id: c.id,
      kind: 'cabinet',
      mark: c.mark.trim(),
      storeyId: c.storeyId,
    }));
  const items = Object.values(m.items ?? {})
    .filter((it) => (m.itemTypes?.[it.typeId]?.function ?? 'furniture') === 'furniture')
    .map((it): FurniturePiece => ({
      id: it.id,
      kind: 'item',
      mark: it.mark?.trim() ?? '',
      storeyId: it.storeyId,
    }));
  return [...cabs, ...items];
}

/** Označení všech kusů: uložené, jinak automaticky (nejmenší volné číslo řady v pořadí přidání). */
export function furnitureMarks(m: Model): Map<Id, string> {
  const pieces = furniturePieces(m);
  const used = new Set([...pieces.flatMap((p) => (p.mark ? [p.mark] : [])), ...assemblyMarks(m)]);
  const next: Record<PieceKind, number> = { cabinet: 1, item: 1 };
  const out = new Map<Id, string>();
  for (const p of pieces) {
    if (p.mark) {
      out.set(p.id, p.mark);
      continue;
    }
    while (used.has(formatMark(p.kind, next[p.kind]))) next[p.kind]++;
    const mark = formatMark(p.kind, next[p.kind]++);
    used.add(mark);
    out.set(p.id, mark);
  }
  return out;
}

export const furnitureMarkOf = (m: Model, id: Id): string | null => furnitureMarks(m).get(id) ?? null;

/** Označení sestav nábytku (A10) – patří do řady atypů, kus je nedostane (A5). */
const assemblyMarks = (m: Model): string[] => Object.values(m.furnitureAssemblies ?? {}).map((a) => a.mark);

/** Nejmenší volné označení řady (nový kus, sestava). */
export function nextFurnitureMark(m: Model, kind: PieceKind): string {
  const used = new Set([...furnitureMarks(m).values(), ...assemblyMarks(m)]);
  let n = 1;
  while (used.has(formatMark(kind, n))) n++;
  return formatMark(kind, n);
}

/** Označení už má jiný kus nebo sestava (bez ohledu na velikost písmen); vrátí id. */
export function markOwner(m: Model, mark: string, own?: Id): Id | null {
  const want = mark.trim().toLowerCase();
  const hit = [...furnitureMarks(m)].find(([id, v]) => id !== own && v.toLowerCase() === want);
  if (hit) return hit[0];
  const a = Object.values(m.furnitureAssemblies ?? {}).find((x) => x.mark.trim().toLowerCase() === want);
  return a && a.id !== own ? a.id : null;
}

/** Kus s novým označením; `manual` = zapsal ho člověk, jinak příznak ručního zápisu zmizí. */
export function marked<T extends { readonly mark?: string; readonly manualMark?: true }>(
  piece: T,
  mark: string,
  manual = false,
): T {
  const { manualMark: _was, ...rest } = piece;
  return { ...rest, mark, ...(manual && { manualMark: true }) } as T;
}

/** Model s jiným uloženým označením kusů (id → označení). */
export function withMarks(m: Model, marks: ReadonlyMap<Id, string>, manual = false): Model {
  if (!marks.size) return m;
  const cabinets = { ...m.cabinets };
  const items = { ...m.items };
  for (const [id, mark] of marks) {
    const c = cabinets[id];
    if (c) cabinets[id] = marked(c, mark, manual);
    const it = items[id];
    if (it) items[id] = marked(it, mark, manual);
  }
  return { ...m, cabinets, items };
}

/**
 * Kopiím předmětů přidělí nejmenší volná označení, kopie skříní nechá bez označení – dostanou ho podle
 * stejných skříní projektu v posledním kroku po příkazu (type-marks.ts). Volá se po každé kopii (služba
 * přesunu a kopie, duplikace podlaží, vložení ze schránky).
 */
export function renumberCopies(m: Model, created: readonly Id[]): Model {
  const fresh = new Set(created);
  const pieces = furniturePieces(m).filter((p) => fresh.has(p.id));
  if (!pieces.length) return m;
  const used = new Set([
    ...[...furnitureMarks(m)].flatMap(([id, v]) => (fresh.has(id) ? [] : [v])),
    ...assemblyMarks(m),
  ]);
  let n = 1;
  const out = new Map<Id, string>();
  for (const p of pieces) {
    if (p.kind === 'cabinet') {
      out.set(p.id, '');
      continue;
    }
    while (used.has(formatMark(p.kind, n))) n++;
    out.set(p.id, formatMark(p.kind, n++));
  }
  return withMarks(m, out);
}
