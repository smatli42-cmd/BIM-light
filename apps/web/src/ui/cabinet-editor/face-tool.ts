// Nástroj „Na plochu“ ve velkém pohledu editoru atypu (navrh-atyp-nabytek-2 3.6, A1c): kurzor nad dílcem
// zvýrazní dílec a ukáže náhled (čára rozdělení, otvor, nová deska), klik spustí příkaz z jádra
// (faceToolAction) – jeden krok Zpět. Shift = rozdělit druhým směrem.
import { faceToolAction, type FaceAction, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX, drawSnapMarker, SELECT } from '../../render/overlay.ts';
import { flag } from '../../flags.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { faceToolOf, setFaceTool } from '../../session/cabinet-face-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import type { Session } from '../../session/session.ts';
import { boardRing, type EditorViewKind } from './editor-drawing.ts';

/** Akce nástroje pod kurzorem (q v px); null = nástroj vypnutý nebo pod kurzorem nic. */
export function faceAt(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  shift: boolean,
): FaceAction | string | null {
  const mode = faceToolOf(id);
  const c = s.model.cabinets?.[id];
  if (!mode || !c) return null;
  return faceToolAction(s.model, c, kind, v.toWorld(q), mode, shift, 3 / v.s);
}

/** Klik nástrojem: spustí příkaz, nebo řekne, proč to tu nejde; vrací, jestli stisk převzal. */
export function faceToolClick(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  shift: boolean,
): boolean {
  if (!faceToolOf(id)) return false;
  const a = faceAt(s, id, kind, v, q, shift);
  if (typeof a === 'string') s.toast(a, 'bad');
  else if (a) {
    const r = s.run(a.command.name, a.command.params);
    if (r.ok && flag('nabytek-menu')) pickResult(s, id, a.boardId, r.created);
  }
  return true;
}

/** Menu nábytku (maketa 1.3): nová deska je vybraná a nástroj skončí; po otvoru deska a její výřezy. */
function pickResult(s: Session, id: string, boardId: string, created: readonly string[]) {
  const hole = faceToolOf(id) === 'hole';
  setFaceTool(s, id, null);
  const c = s.model.cabinets[id];
  if (!c) return;
  const made = c.boards.find((b) => created.includes(b.id));
  pickBoard(s, id, hole ? boardId : (made?.id ?? boardId));
  if (hole) openMenuPage(s, c, 'vyrezy', 'pridat');
}

function poly(ctx: CanvasRenderingContext2D, v: Viewport, pts: readonly Vec2[], closed: boolean) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = v.toScreen(p);
    if (i) ctx.lineTo(q.x, q.y);
    else ctx.moveTo(q.x, q.y);
  });
  if (closed) ctx.closePath();
  ctx.stroke();
}

/** Náhled nástroje u kurzoru: obrys dílce a výsledek čárkovaně. */
export function paintFaceTool(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  id: string,
  kind: EditorViewKind,
  px: Vec2 | null,
  shift: boolean,
) {
  const a = px ? faceAt(s, id, kind, v, px, shift) : null;
  if (!a || typeof a === 'string') return;
  const ring = boardRing(s.model, id, kind, a.boardId);
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 1.5;
  if (ring) poly(ctx, v, ring, true);
  ctx.setLineDash([6, 3]);
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 2;
  poly(ctx, v, a.preview, a.preview.length > 2);
  ctx.setLineDash([]);
  if (px) drawSnapMarker(ctx, px, a.label);
}
