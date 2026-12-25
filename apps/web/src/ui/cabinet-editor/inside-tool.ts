// Nástroj „vložit do vnitřku“ ve velkém pohledu (menu nábytku, maketa 1.3): pod kurzorem náhled nové desky nebo tyče
// s mírami, klik ji vloží příkazem cabinet.addInside (jeden krok Zpět), novou věc vybere a nástroj skončí. Co se
// ukáže, to se vloží – náhled i příkaz počítá planInside z jádra.
import {
  laidSpaces,
  planInside,
  planJoin,
  viewMap,
  type Cabinet,
  type InsideDim,
  type InsideRect,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { drawSnapMarker, FLASH, poly, seg, SELECT, type Ctx } from '../../render/overlay.ts';
import { pickBoard, pickSpaces } from '../../session/cabinet-board.ts';
import { insideToolOf, setInsideTool, type InsideTool } from '../../session/cabinet-inside-tool.ts';
import type { Session } from '../../session/session.ts';
import { uiPx } from '../../session/ui-scale.ts';
import type { EditorViewKind } from './editor-drawing.ts';

const FRONT_ONLY = 'Do vnitřku se vkládá v pohledu Čelo.';

interface Plan {
  readonly ghosts: readonly InsideRect[];
  readonly dims: readonly InsideDim[];
  /** Deska, kterou klik zruší (Sloučit). */
  readonly joins?: string;
}

const pointAt = (s: Session, c: Cabinet, v: Viewport, q: Vec2) => {
  const p = viewMap(s.model, c, 'front').from(v.toWorld(q));
  return { x: p.x, z: p.y };
};

/** Zadání příkazu v bodě kurzoru; Víc naráz nese počet a směr, deska k příčce vybranou příčku. */
const input = (t: InsideTool, point: { x: number; z: number }) => ({
  kind: t.kind as Exclude<InsideTool['kind'], 'join'>,
  point,
  ...(t.boardId && t.kind.startsWith('board') && { boardId: t.boardId }),
  ...(t.kind === 'several' && { count: t.count, dir: t.dir }),
});

function planAt(s: Session, c: Cabinet, t: InsideTool, v: Viewport, q: Vec2): Plan | string {
  const point = pointAt(s, c, v, q);
  if (t.kind !== 'join') return planInside(c, input(t, point));
  const j = planJoin(c, point);
  return typeof j === 'string' ? j : { ghosts: [j.ghost], dims: [], joins: j.boardId };
}

/** Vybere přihrádku v bodě (po sloučení). */
function pickSpaceAt(s: Session, id: string, p: { x: number; z: number }) {
  const c = s.model.cabinets[id];
  const hit =
    c && laidSpaces(c).spaces.find(({ rect: r }) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1);
  pickSpaces(s, id, hit ? [hit.path] : []);
}

/** Klik nástrojem; vrací, jestli stisk převzal. */
export function insideToolClick(s: Session, id: string, kind: EditorViewKind, v: Viewport, q: Vec2): boolean {
  const t = insideToolOf(id);
  const c = s.model.cabinets?.[id];
  if (!t || !c) return false;
  if (kind !== 'front') return (s.toast(FRONT_ONLY, 'bad'), true);
  const plan = planAt(s, c, t, v, q);
  if (typeof plan === 'string') return (s.toast(plan, 'bad'), true);
  const point = pointAt(s, c, v, q);
  if (plan.joins) {
    if (!s.run('cabinet.joinSpaces', { cabinetId: id, boardId: plan.joins }).ok) return true;
    setInsideTool(s, id, null);
    pickSpaceAt(s, id, point);
    return true;
  }
  const r = s.run('cabinet.addInside', { cabinetId: id, ...input(t, point) });
  if (!r.ok) return true;
  setInsideTool(s, id, null);
  pickBoard(s, id, r.created[r.created.length - 1] ?? null);
  return true;
}

const corners = (r: InsideRect): Vec2[] => [
  { x: r.x0, y: r.z0 },
  { x: r.x1, y: r.z0 },
  { x: r.x1, y: r.z1 },
  { x: r.x0, y: r.z1 },
];

/** Míra náhledu: úsečka s příčnými čárkami a číslem na světlém podkladu. */
function paintDim(ctx: Ctx, at: (p: Vec2) => Vec2, d: InsideDim) {
  const h = d.dir === 'h';
  const a = at(h ? { x: d.from, y: d.at } : { x: d.at, y: d.from });
  const b = at(h ? { x: d.to, y: d.at } : { x: d.at, y: d.to });
  seg(ctx, a, b);
  for (const p of [a, b]) seg(ctx, { x: p.x - 3, y: p.y + 3 }, { x: p.x + 3, y: p.y - 3 });
  const text = String(Math.round(Math.abs(d.to - d.from)));
  const size = uiPx(12);
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const w = ctx.measureText(text).width + 6;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(x - w / 2, y - size * 0.7, w, size * 1.4);
  ctx.fillStyle = SELECT;
  ctx.fillText(text, x, y);
}

/** Náhled pod kurzorem: nové desky plné, zrušená přepážka čárkovaně; nejde-li to, důvod u kurzoru. */
export function paintInsideTool(
  ctx: Ctx,
  v: Viewport,
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
  px: Vec2 | null,
) {
  const t = insideToolOf(c.id);
  if (!t || !px || kind !== 'front') return;
  const plan = planAt(s, c, t, v, px);
  if (typeof plan === 'string') return drawSnapMarker(ctx, px, plan);
  const map = viewMap(s.model, c, 'front');
  const at = (p: Vec2) => v.toScreen(map.to(p));
  ctx.save();
  // Zrušená přepážka červeně, nové věci v barvě výběru, obojí čárkovaně (maketa).
  ctx.strokeStyle = plan.joins ? FLASH : SELECT;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = plan.joins ? 2 : 1.5;
  ctx.setLineDash([5, 3]);
  for (const g of plan.ghosts) {
    ctx.globalAlpha = plan.joins ? 0.3 : 0.35;
    const [a, , b] = corners(g).map(at) as [Vec2, Vec2, Vec2, Vec2];
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    ctx.globalAlpha = 1;
    poly(
      ctx,
      v,
      corners(g).map((p) => map.to(p)),
    );
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  for (const d of plan.dims) paintDim(ctx, at, d);
  ctx.restore();
}
