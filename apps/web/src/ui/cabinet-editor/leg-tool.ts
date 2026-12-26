// Nástroj Přidat nohu / lub ve velkém pohledu (připomínka uživatele 2026-12-26 / nohy 4): v půdorysu desky je pod kurzorem
// náhled s mírami od hran desky, klik nohu přidá příkazem cabinet.addTableLeg (jeden krok Zpět) a vybere. Místo i náhled
// počítá jádro (snapNewBar, planBar), co se ukáže, to se přidá. Alt = bez přichycení.
import {
  barDims,
  barRing,
  planBar,
  previewBar,
  profilePickId,
  snapNewBar,
  viewMap,
  type Cabinet,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { drawSnapMarker, poly, SELECT, type Ctx } from '../../render/overlay.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { legToolOf, setLegTool, type LegTool } from '../../session/cabinet-leg-tool.ts';
import type { Session } from '../../session/session.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { dimStyle, paintDim } from './front-overlay.ts';

const PLAN_ONLY = 'Nohy a luby se přidávají v pohledu Půdorys.';

const spotAt = (s: Session, c: Cabinet, t: LegTool, v: Viewport, q: Vec2, free: boolean) =>
  snapNewBar(s.model, c, t.kind, viewMap(s.model, c, 'plan').from(v.toWorld(q)), {
    ...{ free, tol: 8 / v.s, across: t.across },
  });

/** Klik nástrojem; vrací, jestli stisk převzal. */
export function legToolClick(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  free: boolean,
): boolean {
  const t = legToolOf(id);
  const c = s.model.cabinets?.[id];
  if (!t || !c) return false;
  if (kind !== 'plan') return (s.toast(PLAN_ONLY, 'bad'), true);
  const { at } = spotAt(s, c, t, v, q, free);
  const r = s.run('cabinet.addTableLeg', { cabinetId: id, kind: t.kind, ...at, across: t.across });
  if (!r.ok) return true;
  setLegTool(s, id, null);
  pickBoard(s, id, r.created[0] ? profilePickId({ id: r.created[0] }) : null);
  return true;
}

/** Náhled pod kurzorem: obrys nohy a míry ke krajům desky; nejde-li to, důvod u kurzoru. */
export function paintLegTool(
  ctx: Ctx,
  v: Viewport,
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
  px: Vec2 | null,
  free: boolean,
) {
  const t = legToolOf(c.id);
  if (!t || !px || kind !== 'plan') return;
  const spot = spotAt(s, c, t, v, px, free);
  const plan = planBar(s.model, c, t.kind, spot.at, t.across);
  if (typeof plan === 'string') return drawSnapMarker(ctx, px, plan);
  const part = previewBar(s.model, c, plan);
  if (!part) return;
  const map = viewMap(s.model, c, 'plan');
  const ring = barRing(s.model, part).map((p) => map.to(p));
  ctx.save();
  ctx.strokeStyle = SELECT;
  ctx.fillStyle = SELECT;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 3]);
  poly(ctx, v, ring);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  dimStyle(ctx, SELECT);
  for (const d of barDims(s.model, c, 'plan', part)) paintDim(ctx, v, d);
  ctx.restore();
  drawSnapMarker(ctx, v.toScreen(map.to(spot.at)), plan.restore ? 'vrátit smazanou' : spot.label || null);
}
