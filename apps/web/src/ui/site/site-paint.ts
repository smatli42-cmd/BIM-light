// Vykreslení situace do plátna okna: kresba z jádra, nad ní vybraná parcela a číslo v rámečku s odkazovou čárou
// (maketa SA1). Severku a zdroj ukazuje okno v rohu a ve spodní liště, na papíře jsou v kresbě.
import {
  drawView,
  jtskToPlan,
  planFrame,
  SITE_ROLE,
  type Drawing,
  type PlacedNumber,
  type Primitive,
  type Vec2,
  type View,
} from '@bim-light/core';
import type { SiteSurface } from '../../interaction/site/surface.ts';
import { viewDrawing } from '../../render/drawings.ts';
import { MARK_COLOR } from '../../render/highlight.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, drawPrimitive, pathOf, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { pickedParcel } from '../../session/site-ui.ts';

const onScreen = new WeakMap<Drawing, { readonly text: number; readonly d: Drawing }>();

/** Kresba pro okno: čitelné texty, severka a zdroj jsou v rohu okna a ve spodní liště. */
function screenDrawing(s: Session, view: View, text: number): Drawing {
  const paper = viewDrawing(s, s.model, view.id);
  const known = onScreen.get(paper);
  if (known?.text === text) return known.d;
  const d = drawView(s.model, view.id, { text });
  onScreen.set(paper, { text, d });
  return d;
}

/** Číslo v modrém rámečku na místě `at`; od původního místa čárkovaná čára s kroužkem. */
function numberBox(r: RenderContext, n: PlacedNumber, at: Vec2, linked: boolean, ink: string) {
  const { ctx, v } = r;
  const blue = MARK_COLOR.select;
  const [a, b] = [v.toScreen(n.origin), v.toScreen(at)];
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = blue;
  ctx.lineWidth = 1;
  if (linked) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = PAPER_BG.light;
  if (linked) {
    ctx.beginPath();
    ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const w = (n.box.max.x - n.box.min.x) * v.s + 6;
  const h = (n.box.max.y - n.box.min.y) * v.s + 2;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(b.x - w / 2, b.y - h / 2, w, h, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const text: Primitive = {
    kind: 'text',
    at,
    text: n.parcel.number,
    heightMm: n.heightMm,
    angle: 0,
    bold: true,
    color: ink,
    source: { role: SITE_ROLE.number },
  };
  drawPrimitive(r, text);
}

function drawPicked(r: RenderContext, surface: SiteSurface, d: Drawing) {
  const { s, tool } = surface;
  const p = pickedParcel(s);
  if (!p) return;
  const { ctx } = r;
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = MARK_COLOR.select;
  const g = planFrame(s.model.project.georef, surface.view?.sitePlan);
  pathOf(
    r,
    (p.rings[0] ?? []).map((q) => jtskToPlan(g, q)),
    true,
  );
  ctx.fill();
  ctx.restore();
  const n = tool.picked;
  if (!n) return;
  const at = tool.dragged?.at ?? n.at;
  const own = d.primitives.find((x) => x.kind === 'text' && x.source.elementId === p.id);
  numberBox(r, n, at, n.moved || !!tool.dragged, own?.kind === 'text' ? own.color : '#000000');
}

/** Číslo pod kurzorem: rámeček barvou předvýběru. */
function drawHover({ ctx, v }: RenderContext, { tool, cursor }: SiteSurface) {
  const n = cursor.inside && !tool.dragged ? tool.hovered : null;
  if (!n) return;
  const [a, b] = [v.toScreen(n.box.min), v.toScreen(n.box.max)];
  ctx.strokeStyle = MARK_COLOR.hover;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([]);
  ctx.strokeRect(a.x, b.y, b.x - a.x, a.y - b.y);
}

/** Vykreslí situaci; při prvním kreslení přiblíží na výřez. Prázdná situace čeká na podklady. */
export function sitePainter(canvas: HTMLCanvasElement, surface: SiteSurface, panning: () => boolean) {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  let fitted: unknown = null;
  return () => {
    const { s, viewport: v, view, tool } = surface;
    if (!view) return;
    // Nový výřez (přidané podklady) = nové přiblížení.
    const frame = view.crop ?? 'all';
    if (fitted !== frame) {
      surface.zoomTo(false);
      // Spodní lišta ukazuje přiblížení a zdroj podkladů tohoto okna.
      queueMicrotask(() => s.changed());
    }
    fitted = frame;
    const d = screenDrawing(s, view, surface.textScale);
    canvas.dataset['primitives'] = String(d.primitives.length);
    canvas.dataset['view'] = JSON.stringify({ s: v.s, ox: v.ox, oy: v.oy });
    canvas.style.cursor = panning() || tool.dragged ? 'grabbing' : tool.hovered ? 'grab' : 'default';
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER_BG[s.paper];
    ctx.fillRect(0, 0, v.width, v.height);
    const r: RenderContext = {
      ctx,
      v,
      pens: s.model.display.penTable,
      scale: d.scale,
      paper: s.paper,
      hairline: !s.screen.trueWeight,
    };
    const moved = tool.picked?.parcel.id;
    const shown = moved ? { ...d, primitives: d.primitives.filter((p) => !isNumber(p, moved)) } : d;
    drawDrawing(r, shown);
    drawPicked(r, surface, d);
    drawHover(r, surface);
  };
}

const NUMBER_PARTS: ReadonlySet<string> = new Set([SITE_ROLE.number, 'odkazová čára čísla']);
/** Vybrané číslo se kreslí v rámečku, v kresbě se vynechá i s čárou a podkladem. */
const isNumber = (p: Primitive, parcelId: string) =>
  p.source.elementId === parcelId && (p.kind === 'fill' || NUMBER_PARTS.has(p.source.role ?? ''));
