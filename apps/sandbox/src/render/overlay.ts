// Pomocné značky přes výkres: světle modré [R, katalog kreslení 2] – přichycení, pomocné čáry,
// uzly, dočasné kóty, zámky a kolečka. Jsou to prvky rozhraní, ne kresba modelu.
import {
  isOutlineRef,
  allWallGeometry,
  beamOutline,
  findBeam,
  findRoof,
  roofGeometry,
  edgePath,
  facePath,
  findSlab,
  roomInfo,
  openingOutline,
  tessellate,
  type Id,
  type Vec2,
  type Model,
} from '@bim-light/core';
import { uiPx } from '../session/ui-scale.ts';
import type { Session } from '../session/session.ts';
import type { Overlay } from '../interaction/types.ts';

export const AUX = '#2b8cff';
export const AUX_LIGHT = '#8cc6ff';
export const SELECT = '#1565c0';
export const FLASH = '#c62828';

export type Ctx = CanvasRenderingContext2D;

export function seg(ctx: Ctx, a: Vec2, b: Vec2) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function poly(ctx: Ctx, s: Session, pts: readonly Vec2[], closed = true) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = s.viewport.toScreen(p);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  if (closed) ctx.closePath();
}

/** Obrysy stěn a otvorů (výběr, zvýraznění pod kurzorem). */
export function drawWallOutlines(
  ctx: Ctx,
  s: Session,
  ids: readonly Id[],
  color: string,
  width: number,
  model: Model = s.model,
) {
  const geoms = allWallGeometry(model, s.storeyId, s.view.cutPlane);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (const id of ids)
    for (const [loop, closed] of outlinesOf(model, id, geoms)) {
      poly(ctx, s, loop, closed);
      ctx.stroke();
    }
}

/** Obrysy prvku pro zvýraznění: [smyčka, uzavřená]; střecha = hrany (otevřené čáry). */
function outlinesOf(
  model: Model,
  id: Id,
  geoms: ReturnType<typeof allWallGeometry>,
): [readonly Vec2[], boolean][] {
  const o = model.openings[id];
  if (o) return [[openingOutline(model, o), true]];
  const room = model.rooms[id];
  if (room) {
    const g = roomInfo(model, room);
    return [g.outline, ...g.holes].filter((l) => l.length).map((l) => [l, true]);
  }
  const beam = findBeam(model, id);
  if (beam) return [[beamOutline(model, beam), true]];
  const roof = findRoof(model, id);
  if (roof) return roofGeometry(model, roof).lines.map((l) => [[l.a, l.b], false]);
  const slab = findSlab(model, id) ?? model.slabOpenings[id];
  if (slab) return [[slab.outline, true]];
  return (geoms.get(id)?.outlines ?? []).map((l) => [l, true]);
}

function drawSnap(ctx: Ctx, s: Session, o: Overlay) {
  if (!o.snap) return;
  const p = s.viewport.toScreen(o.snap.point);
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(p.x - 5, p.y - 5, 10, 10);
  if (!o.snap.label) return;
  ctx.font = `${uiPx(12)}px system-ui, sans-serif`;
  ctx.fillStyle = AUX;
  ctx.fillText(o.snap.label, p.x + 10, p.y - 10);
}

export function drawOverlay(ctx: Ctx, s: Session, o: Overlay) {
  const v = s.viewport;
  // Předzvýraznění jen pod kurzorem v okně (po odjetí myši, např. do 3D okna, zmizí).
  if (o.hover?.length && s.cursor.inside) drawWallOutlines(ctx, s, o.hover, AUX_LIGHT, 1.5);
  if (o.selected?.length) drawWallOutlines(ctx, s, o.selected, SELECT, 2);
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1;
  for (const g of o.ghosts ?? []) {
    poly(ctx, s, g);
    ctx.fillStyle = 'rgba(43,140,255,0.12)';
    ctx.fill();
    ctx.stroke();
  }
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = AUX_LIGHT;
  for (const [a, b] of o.guides ?? []) seg(ctx, v.toScreen(a), v.toScreen(b));
  ctx.setLineDash([]);
  ctx.strokeStyle = AUX;
  for (const [a, b] of o.lines ?? []) seg(ctx, v.toScreen(a), v.toScreen(b));
  for (const m of o.markers ?? []) {
    const p = v.toScreen(m);
    seg(ctx, { x: p.x - 6, y: p.y }, { x: p.x + 6, y: p.y });
    seg(ctx, { x: p.x, y: p.y - 6 }, { x: p.x, y: p.y + 6 });
  }
  const geoms = allWallGeometry(s.model, s.storeyId);
  ctx.lineWidth = 3;
  for (const f of o.faces ?? []) {
    const g = isOutlineRef(f) ? undefined : geoms.get(f.wallId);
    const path = isOutlineRef(f) || f.openingId ? facePath(s.model, f) : g ? edgePath(g, f.face) : undefined;
    if (!path) continue;
    poly(ctx, s, tessellate(path), false);
    ctx.stroke();
  }
  drawSnap(ctx, s, o);
  if (o.box) {
    const { a, b, crossing } = o.box;
    ctx.lineWidth = 1;
    ctx.setLineDash(crossing ? [5, 3] : []);
    ctx.fillStyle = crossing ? 'rgba(76,175,80,0.08)' : 'rgba(43,140,255,0.08)';
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    ctx.setLineDash([]);
  }
}

/** Dvojitá šipka překlopení: krátká úsečka kolmo na stěnu s hroty na obou koncích. */
function drawFlipArrows(ctx: Ctx, at: Vec2, d: Vec2) {
  const L = 9;
  const n = { x: -d.y, y: d.x };
  const a = { x: at.x - d.x * L, y: at.y - d.y * L };
  const b = { x: at.x + d.x * L, y: at.y + d.y * L };
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(at.x, at.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  for (const [p, s] of [
    [a, 1],
    [b, -1],
  ] as const) {
    ctx.moveTo(p.x + (d.x * 4 + n.x * 3.5) * s, p.y + (d.y * 4 + n.y * 3.5) * s);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(p.x + (d.x * 4 - n.x * 3.5) * s, p.y + (d.y * 4 - n.y * 3.5) * s);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawGrips(
  ctx: Ctx,
  grips: readonly { readonly end: string; readonly at: Vec2; readonly dir?: Vec2 }[],
) {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  for (const g of grips) {
    if (g.end === 'flip') {
      drawFlipArrows(ctx, g.at, g.dir ?? { x: 0, y: -1 });
      continue;
    }
    if (g.end === 'thick-start' || g.end === 'thick-end') {
      // Úchyt tloušťky lichoběžníkové stěny: kosočtverec (STAV-steny-tvar).
      ctx.beginPath();
      [
        [0, -5.5],
        [5.5, 0],
        [0, 5.5],
        [-5.5, 0],
      ].forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, g.at.x + (x ?? 0), g.at.y + (y ?? 0)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      continue;
    }
    if (g.end === 'mid') {
      ctx.beginPath();
      ctx.arc(g.at.x, g.at.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      continue;
    }
    ctx.fillRect(g.at.x - 4, g.at.y - 4, 8, 8);
    ctx.strokeRect(g.at.x - 4, g.at.y - 4, 8, 8);
  }
}

/**
 * Značky napojení v rohu vybrané stěny (interaction/join-markers.ts): kolečko a v něm „T“ – příčka leží ve
 * směru průběžné stěny; u Automaticky / Pokos šikmá čárka, u Bez napojení dvě rovnoběžky (mezera).
 */
export function drawJoinMarkers(
  ctx: Ctx,
  markers: readonly { readonly at: Vec2; readonly dir: Vec2; readonly style: string }[],
) {
  ctx.save();
  ctx.lineWidth = 1.6;
  for (const m of markers) {
    const { at, dir: d } = m;
    const n = { x: -d.y, y: d.x };
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = AUX;
    ctx.beginPath();
    ctx.arc(at.x, at.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    const line = (a: Vec2, b: Vec2) => (
      ctx.moveTo(at.x + a.x, at.y + a.y),
      ctx.lineTo(at.x + b.x, at.y + b.y)
    );
    const v = (u: Vec2, k: number) => ({ x: u.x * k, y: u.y * k });
    const plus = (a: Vec2, b: Vec2) => ({ x: a.x + b.x, y: a.y + b.y });
    if (m.style === 'through' || m.style === 'butt') {
      // Příčka „T“ ve směru průběžné stěny, nožka ve směru té, která na ni dosedá.
      const [bar, leg] = m.style === 'through' ? [d, n] : [n, d];
      line(v(bar, -5), v(bar, 5));
      line({ x: 0, y: 0 }, v(leg, 5));
    } else if (m.style === 'none') {
      line(plus(v(n, -2), v(d, -5)), plus(v(n, -2), v(d, 5)));
      line(plus(v(n, 2), v(d, -5)), plus(v(n, 2), v(d, 5)));
    } else line(plus(v(d, -4), v(n, -4)), plus(v(d, 4), v(n, 4)));
    ctx.stroke();
  }
  ctx.restore();
}
