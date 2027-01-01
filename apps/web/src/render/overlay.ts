// Pomocné značky přes výkres: světle modré [R, katalog kreslení 2] – přichycení, pomocné čáry,
// uzly, dočasné kóty, zámky a kolečka. Jsou to prvky rozhraní, ne kresba modelu.
import {
  mergedOutline,
  isOutlineRef,
  allWallGeometry,
  edgePath,
  facePathOrNull,
  solvedFooting,
  tessellate,
  type Id,
  type Vec2,
  type Model,
} from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { uiPx } from '../session/ui-scale.ts';
import type { Session } from '../session/session.ts';
import type { Overlay } from '../interaction/types.ts';
import { outlinesOf } from './outlines.ts';

export const AUX = '#2b8cff';
export const AUX_LIGHT = '#8cc6ff';
export const SELECT = '#1565c0';
export const FLASH = '#c62828';
/** Varování kontroly. */
export const WARN = '#d32f2f';

export type Ctx = CanvasRenderingContext2D;

export function seg(ctx: Ctx, a: Vec2, b: Vec2) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export function poly(ctx: Ctx, v: Viewport, pts: readonly Vec2[], closed = true) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = v.toScreen(p);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  if (closed) ctx.closePath();
}

/** Obrysy prvků všech druhů (výběr, zvýraznění pod kurzorem); obrys druhu dává tabulka v outlines.ts. */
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
    for (const [loop, closed] of outlinesOf(model, id, geoms, s.view)) {
      poly(ctx, s.viewport, loop, closed);
      ctx.stroke();
    }
}

/** Značka přichycení s popiskem (čtvereček) – půdorys, papír razítka a výkresu (základ 20). */
export function drawSnapMarker(ctx: Ctx, p: Vec2, label: string | null) {
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(p.x - 5, p.y - 5, 10, 10);
  if (!label) return;
  ctx.font = `${uiPx(12)}px system-ui, sans-serif`;
  ctx.fillStyle = AUX;
  ctx.fillText(label, p.x + 10, p.y - 10);
}

/** Pomocné čáry (tečkovaně, světle modré) – půdorys i papír. */
export function drawGuideLines(
  ctx: Ctx,
  toScreen: (p: Vec2) => Vec2,
  guides: readonly (readonly [Vec2, Vec2])[],
) {
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = AUX_LIGHT;
  for (const [a, b] of guides) seg(ctx, toScreen(a), toScreen(b));
  ctx.setLineDash([]);
}

/** Šedá rozpracovaného zbytku (barva rozhraní, ne kresby modelu). */
const PENDING = '#9a9a9a';

function fillAll(ctx: Ctx, v: Viewport, rings: readonly (readonly Vec2[])[], alpha = 0.13) {
  ctx.beginPath();
  for (const ring of rings) {
    ring.forEach((p, i) => {
      const q = v.toScreen(p);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
    ctx.closePath();
  }
  ctx.fillStyle = `rgba(43,140,255,${alpha})`;
  ctx.fill('evenodd');
}

/** Popisky v náhledu, na střed. */
function drawNotes(ctx: Ctx, v: Viewport, notes: NonNullable<Overlay['notes']>) {
  ctx.save();
  ctx.font = `${uiPx(12)}px system-ui, sans-serif`;
  ctx.fillStyle = AUX;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const n of notes) {
    const p = v.toScreen(n.at);
    ctx.fillText(n.text, p.x, p.y);
  }
  ctx.restore();
}

/** Místa platných kliků plnou tečkou, co klik nevezme čárkovaně barvou varování. */
function drawPicks(ctx: Ctx, v: Viewport, o: Overlay) {
  if (!o.picks?.length && !o.barred?.length) return;
  ctx.save();
  ctx.fillStyle = SELECT;
  for (const m of o.picks ?? []) {
    const p = v.toScreen(m);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = WARN;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  for (const g of o.barred ?? []) {
    poly(ctx, v, g, false);
    ctx.stroke();
  }
  ctx.restore();
}

/** Náhled, pomocné čáry a zadané body – půdorys i okno řezu. */
export function drawMarks(ctx: Ctx, v: Viewport, o: Overlay) {
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1;
  if (o.strong?.length) {
    ctx.save();
    ctx.strokeStyle = SELECT;
    ctx.lineWidth = 5;
    for (const g of o.strong) {
      poly(ctx, v, g, false);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const g of o.ghosts ?? []) {
    poly(ctx, v, g);
    ctx.fillStyle = 'rgba(43,140,255,0.12)';
    ctx.fill();
    ctx.stroke();
  }
  for (const g of o.symbols ?? []) {
    poly(ctx, v, g, false);
    ctx.stroke();
  }
  ctx.setLineDash([9, 3, 2, 3]);
  for (const [a, b] of o.axes ?? []) seg(ctx, v.toScreen(a), v.toScreen(b));
  ctx.setLineDash([6, 4]);
  for (const g of o.dashed ?? []) {
    poly(ctx, v, g);
    ctx.stroke();
  }
  // Výplň najednou (evenodd), ať uvnitř mezikruží pasů zůstane kresba čistá.
  ctx.setLineDash([]);
  if (o.dashed?.length) fillAll(ctx, v, o.dashed);
  drawNotes(ctx, v, o.notes ?? []);
  ctx.strokeStyle = PENDING;
  for (const g of o.pending ?? []) {
    poly(ctx, v, g);
    ctx.fillStyle = 'rgba(128,128,128,0.12)';
    ctx.fill();
    ctx.stroke();
  }
  drawGuideLines(ctx, (p) => v.toScreen(p), o.guides ?? []);
  drawPicks(ctx, v, o);
  ctx.strokeStyle = AUX;
  for (const [a, b] of o.lines ?? []) seg(ctx, v.toScreen(a), v.toScreen(b));
  for (const m of o.markers ?? []) {
    const p = v.toScreen(m);
    seg(ctx, { x: p.x - 6, y: p.y }, { x: p.x + 6, y: p.y });
    seg(ctx, { x: p.x, y: p.y - 6 }, { x: p.x, y: p.y + 6 });
  }
}

/** Značka přichycení a rámeček výběru – půdorys i okno řezu. */
export function drawPointerMarks(ctx: Ctx, v: Viewport, o: Overlay) {
  if (o.snap) drawSnapMarker(ctx, v.toScreen(o.snap.point), o.snap.label);
  if (o.box) drawSelectBox(ctx, o.box);
}

/** Půdorys, do kterého se výběr kreslí: aktivní, nebo okno vedle rozvinutého pasu. */
interface PlanWindow {
  readonly view: Session['view'];
  readonly viewport: Viewport;
}

/** Vybraný pas (maketa N3): výplň obrysu dna a čerchovaná osa. */
export function drawFootingSelection(ctx: Ctx, w: PlanWindow, ids: readonly Id[], model: Model) {
  if (w.view.kind !== 'foundation') return;
  for (const f of ids.flatMap((id) => solvedFooting(model, id) ?? [])) {
    fillAll(
      ctx,
      w.viewport,
      mergedOutline(f.bodies).map((p) => p.outer),
      0.2,
    );
    ctx.setLineDash([9, 3, 2, 3]);
    ctx.strokeStyle = SELECT;
    ctx.lineWidth = 1.3;
    poly(ctx, w.viewport, tessellate(f.axis), false);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawOverlay(ctx: Ctx, s: Session, o: Overlay) {
  const v = s.viewport;
  // Předzvýraznění jen pod kurzorem v okně (po odjetí myši, např. do 3D okna, zmizí).
  if (o.hover?.length && s.cursor.inside) drawWallOutlines(ctx, s, o.hover, AUX_LIGHT, 1.5);
  if (o.selected?.length) drawWallOutlines(ctx, s, o.selected, SELECT, 2);
  drawMarks(ctx, v, o);
  const geoms = allWallGeometry(s.model, s.storeyId);
  ctx.lineWidth = 3;
  for (const f of o.faces ?? []) {
    const g = isOutlineRef(f) ? undefined : geoms.get(f.wallId);
    const own = isOutlineRef(f) || f.openingId || f.face === 'layer' ? null : f.face;
    const path = own === null ? facePathOrNull(s.model, f) : g ? edgePath(g, own) : undefined;
    if (!path) continue;
    poly(ctx, v, tessellate(path), false);
    ctx.stroke();
  }
  drawPointerMarks(ctx, v, o);
}

/** Rámeček výběru (obrazovka): zleva doprava plná čára, zprava doleva (crossing) čárkovaná – půdorys i papír. */
export function drawSelectBox(ctx: Ctx, box: { a: Vec2; b: Vec2; crossing: boolean }) {
  const { a, b, crossing } = box;
  ctx.lineWidth = 1;
  ctx.setLineDash(crossing ? [5, 3] : []);
  ctx.fillStyle = crossing ? 'rgba(76,175,80,0.08)' : 'rgba(43,140,255,0.08)';
  ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  ctx.setLineDash([]);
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
