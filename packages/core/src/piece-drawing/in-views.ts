// Pohledy výkresu kusu ve sloupci Pohledy (připomínka uživatele 2026-12-27: Projekt → Pohledy → Výkresy): krátké názvy
// řádků, pohledy kusu pohromadě a zařazení celého kusu i jednotlivých pohledů (`inViews`).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { pieceDrawingName, pieceSections, pieceViewName, pieceViews3d } from './names.ts';
import { pieceDrawingsOf } from './scope.ts';
import { PIECE_VIEW_SIDE_NAMES, type PieceDrawing, type PieceViewRef, type PieceViewSide } from './types.ts'; // prettier-ignore

/** Pohled výkresu kusu v seznamu: `short` je název pod jménem kusu („čelo“), `name` celý („A3 Pult – čelo“). */
export interface PieceViewRow {
  readonly kind: 'section' | 'view3d';
  readonly id: Id;
  readonly name: string;
  readonly short: string;
  readonly inViews: boolean;
}

/** Slova v úzkém seznamu; titulek kresby na listu má plný název (PIECE_VIEW_SIDE_NAMES). */
const ROW_NAMES: Partial<Record<PieceViewSide, string>> = {
  left: 'zleva',
  right: 'zprava',
  section: 'svislý řez',
};

function sectionRow(s: Section & { readonly piece: PieceViewRef }): string {
  const row = ROW_NAMES[s.piece.side];
  if (!row) return pieceViewName(s);
  return s.mark === s.piece.side ? row : `${row} ${s.mark}`;
}

/** Kopie „A3 Pult – řez A (2)“ → „svislý řez A (2)“, i když se kus mezitím jmenuje jinak; jiný název = null. */
function copyRow(side: PieceViewSide | '3D', name: string): string | null {
  const word = side === '3D' ? side : PIECE_VIEW_SIDE_NAMES[side];
  const at = name.lastIndexOf(` – ${word}`);
  const rest = name.slice(at + 3 + word.length);
  if (at < 0 || !/^( \S+)? \(\d+\)$/.test(rest)) return null;
  return `${(side !== '3D' && ROW_NAMES[side]) || word}${rest}`;
}

/** Pohledy výkresu v pořadí založení, 3D na konci. */
export function pieceViewRows(m: Model, d: PieceDrawing): PieceViewRow[] {
  const head = `${pieceDrawingName(m, d)} – `;
  const cut = (name: string) => (name.startsWith(head) ? name.slice(head.length) : name);
  return [
    ...pieceSections(m, d.id).map((s) => ({
      ...{ kind: 'section' as const, id: s.id, name: s.name, inViews: !!s.inViews },
      short: s.piece.named ? (copyRow(s.piece.side, s.name) ?? cut(s.name)) : sectionRow(s),
    })),
    ...pieceViews3d(m, d.id).map((v) => ({
      ...{ kind: 'view3d' as const, id: v.id, name: v.name, inViews: !!v.inViews },
      // Název 3D pohledu za přejmenovaným kusem nejde; výchozí se pozná podle konce.
      short: v.name.endsWith(' – 3D') ? '3D' : (copyRow('3D', v.name) ?? cut(v.name)),
    })),
  ];
}

export interface PieceViewGroup {
  readonly drawing: PieceDrawing;
  readonly name: string;
  readonly rows: readonly PieceViewRow[];
}

/** Výkresy kusů s pohledy pohromadě; `inViews` = jen pohledy zařazené mezi Pohledy a kusy, které nějaký mají. */
export function pieceViewGroups(m: Model, inViews = false): PieceViewGroup[] {
  const all = pieceDrawingsOf(m).map((drawing) => ({
    ...{ drawing, name: pieceDrawingName(m, drawing) },
    rows: pieceViewRows(m, drawing).filter((r) => r.inViews || !inViews),
  }));
  return inViews ? all.filter((g) => g.rows.length) : all;
}

/** Zařadí pohledy (řezy a 3D) mezi Pohledy nebo je odebere; beze změny vrátí týž model. */
export function setInViews(m: Model, ids: ReadonlySet<Id>, on: boolean): Model {
  const mark = <T extends { readonly inViews?: boolean }>(all: Readonly<Record<Id, T>>) => {
    const hit = Object.entries(all).filter(([id, x]) => ids.has(id) && !!x.inViews !== on);
    return hit.length
      ? { ...all, ...Object.fromEntries(hit.map(([id, x]) => [id, { ...x, inViews: on }])) }
      : all;
  };
  const [sections, views3d] = [mark(m.sections), mark(m.views3d)];
  return sections === m.sections && views3d === m.views3d ? m : { ...m, sections, views3d };
}
