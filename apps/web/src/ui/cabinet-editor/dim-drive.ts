// Řídicí kóty v editoru atypu (navrh-atyp-nabytek-2 3.4, A1a; Rozhodl Code 2–3 podle Revitu): klik na číslo
// úseku, jehož konec patří vybranému dílci, otevře políčko – přepsání posune vybraný dílec. Bez takového
// výběru nabídka „Vyberte dílec, který se má posunout“ (levý klik). Zámek u čísla zamyká úsek (vazba
// „posuň s sebou“). Výpočet a změny dělá jádro (cabinet.setDimValue, cabinet.lockDim).
import { anchorKey, dimSegments, type Cabinet, type Vec2 } from '@bim-light/core';
import { AUX, SELECT } from '../../render/overlay.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import type { DimLabel } from './front-overlay.ts';

/** Úsek vlastní kóty pod číslem: dílce konců (s odkazem), zámek a jestli jde zamknout. */
export function dimEnds(c: Cabinet, l: DimLabel) {
  const t = l.dim.target;
  if (t.kind !== 'user' || t.segment === undefined) return null;
  const d = c.dims?.find((x) => x.id === t.id);
  const seg = d && dimSegments(c, d)?.[t.segment];
  if (!d || !seg) return null;
  const [a, b] = [d.anchors?.[seg.from], d.anchors?.[seg.to]];
  const boards = [...new Set([a, b].flatMap((x) => (x ? [anchorKey(x)] : [])))];
  return {
    dimId: d.id,
    segment: t.segment,
    boards,
    locked: seg.locked,
    lockable: !!a && !!b && !a.cutout && !b.cutout && boards.length === 2,
  };
}

/** Název konce kóty v nabídce: dílec, nebo otvor v dílci (klíč dílec#výřez). */
function endName(c: Cabinet, key: string): string {
  const [board, cut] = key.split('#');
  const b = c.boards.find((x) => x.id === board);
  const name = `${b?.name ?? board} (${board})`;
  return cut ? `Otvor ${cut} v dílci ${name}` : name;
}

/** Co posune přepis čísla kóty (dílec nebo dílec#výřez) – zvolené klikem nebo v nabídce. */
let chosen: string | null = null;
export const chooseDimMove = (key: string | null) => void (chosen = key);
export function takeDimMove(): string | undefined {
  const k = chosen ?? undefined;
  chosen = null;
  return k;
}

/** Výběr dílce u čísla kóty (nabídka na levý klik). */
export interface DimMove {
  readonly label: DimLabel;
  readonly boards: readonly { id: string; name: string }[];
}

/**
 * Klik na číslo vlastní kóty (přepínač atyp-a1): vybraný dílec na konci úseku = políčko čísla; jinak
 * nabídka dílců konců. Vrací false, když úsek nemá konec u dílce (stará kóta = jen výběr).
 */
export function userDimTap(
  s: Session,
  id: string,
  l: DimLabel,
  open: { input: (l: DimLabel) => void; menu: (m: DimMove) => void },
): boolean {
  const c = s.model.cabinets?.[id];
  const e = c && dimEnds(c, l);
  if (!c || !e?.boards.length) return false;
  const sel = pickedBoardsOf(id);
  // Jasný konec: vybraný dílec na konci úseku, nebo jediný konec (i rozměr dílce / otvoru) = rovnou číslo.
  const only = sel.length === 1 && e.boards.includes(sel[0] as string) ? sel[0] : e.boards[0];
  if (only && (e.boards.length === 1 || only === sel[0])) {
    chooseDimMove(only);
    open.input(l);
    return true;
  }
  open.menu({ label: l, boards: e.boards.map((k) => ({ id: k, name: endName(c, k) })) });
  return true;
}

/** Střed ikony zámku vedle čísla. */
const lockAt = (l: DimLabel): Vec2 => ({ x: l.x + l.hw + 9, y: l.y });

/** Zámek u čísla zamykatelného úseku: zavřený (zamčeno) modře, otevřený šedě. */
export function paintDimLocks(ctx: CanvasRenderingContext2D, c: Cabinet, labels: readonly DimLabel[]) {
  ctx.save();
  ctx.lineWidth = 1.25;
  for (const l of labels) {
    const e = dimEnds(c, l);
    if (!e?.lockable) continue;
    const p = lockAt(l);
    ctx.strokeStyle = e.locked ? SELECT : AUX;
    ctx.strokeRect(p.x - 4, p.y - 1, 8, 6);
    ctx.beginPath();
    if (e.locked) ctx.arc(p.x, p.y - 1, 3, Math.PI, 0);
    else ctx.arc(p.x + 2, p.y - 3, 3, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/** Klik na ikonu zámku: zamkne / odemkne úsek; vrací, jestli to byl zámek. */
export function lockTap(s: Session, id: string, labels: readonly DimLabel[], q: Vec2): boolean {
  const c = s.model.cabinets?.[id];
  if (!c) return false;
  for (const l of labels) {
    const e = dimEnds(c, l);
    const p = lockAt(l);
    if (!e?.lockable || Math.abs(q.x - p.x) > 6 || Math.abs(q.y - p.y) > 7) continue;
    s.run('cabinet.lockDim', { cabinetId: id, dimId: e.dimId, segment: e.segment, locked: !e.locked });
    return true;
  }
  return false;
}
