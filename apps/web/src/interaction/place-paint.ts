// Pomůcky ručního umístění (standard-rucni-kresleni 2.4–2.8): zvýrazněná cílová plocha, čáry přichycení, náhled kusu,
// živé míry od hran a rozepsané číslo. Stejně v pohledech editoru, na rozvinuté desce i nad 3D.
import {
  faceExtent,
  faceFrame,
  spotPoint,
  type Face,
  type FaceMount,
  type Id,
  type Item,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { AUX, AUX_LIGHT, drawSnapMarker, FLASH, seg, SELECT, type Ctx } from '../render/overlay.ts';
import { placeStateOf, type TypedField } from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';
import { uiPx } from '../session/ui-scale.ts';
import { paintJob } from './board-paint.ts';
import { itemOnScreen, paintItem, ringPath, type Project } from './item-paint.ts';
import { placePlan, toCentre, type PlacePlan } from './item-placer.ts';

/** Kratší kótu pohled ukazuje z hrany. */
const MIN_PX = 8;

export function paintFace(ctx: Ctx, to: Project, m: Model, face: Face, u?: number) {
  const f = faceFrame(m, face.host, face.side, u);
  if (!f) return;
  ctx.save();
  ctx.beginPath();
  for (const r of f.rings)
    ringPath(
      ctx,
      r.map((p) => to(spotPoint(f, face.side, p.x, p.y))),
    );
  ctx.fillStyle = AUX_LIGHT;
  ctx.globalAlpha = 0.28;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** Kóta mezi dvěma body obrazovky s číslem na světlém podkladu; `typed` = číslo se právě píše. */
export function paintSpan(ctx: Ctx, a: Vec2, b: Vec2, text: string, typed = false) {
  if (Math.hypot(b.x - a.x, b.y - a.y) < MIN_PX && !typed) return;
  ctx.save();
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 1;
  seg(ctx, a, b);
  for (const p of [a, b]) seg(ctx, { x: p.x - 3, y: p.y + 3 }, { x: p.x + 3, y: p.y - 3 });
  const size = uiPx(12);
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const w = ctx.measureText(text).width + 8;
  ctx.fillStyle = typed ? '#ffffff' : 'rgba(255, 255, 255, 0.88)';
  ctx.fillRect(x - w / 2, y - size * 0.75, w, size * 1.5);
  if (typed) ctx.strokeRect(x - w / 2, y - size * 0.75, w, size * 1.5);
  ctx.fillStyle = SELECT;
  ctx.fillText(text, x, y);
  ctx.restore();
}

interface Edge {
  readonly key: TypedField;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly mm: number;
}

/** Vzdálenost zleva (pod kusem) a shora (nad kusem) v soustavě plochy; díl se měří ke středu. */
export function edgeSpans(m: Model, it: Item, mount: FaceMount): Edge[] {
  const x = faceExtent(m, it, mount);
  if (!x) return [];
  const mid = toCentre(m, { ...it, mount });
  const [w, h] = mid ? [0, 0] : [x.w, x.h];
  const s = x.flip ? 1 : -1;
  const from = x.flip ? x.u1 : x.u0;
  const to = mount.u + (s * w) / 2;
  const low = Math.max(x.v0, mount.v - x.h / 2 - (x.v1 - x.v0) * 0.04);
  const top = mount.v + h / 2;
  return [
    { key: 'left', a: { x: from, y: low }, b: { x: to, y: low }, mm: (from - to) * s },
    { key: 'top', a: { x: mount.u, y: x.v1 }, b: { x: mount.u, y: top }, mm: x.v1 - top },
  ];
}

export type Typed = Readonly<Partial<Record<TypedField, string>>>;

/** Živé míry kusu od hran jeho plochy. */
export function paintEdges(
  ctx: Ctx,
  to: Project,
  m: Model,
  it: Item,
  mount: FaceMount,
  typed: Typed = {},
  field?: TypedField,
) {
  const f = faceFrame(m, mount.host, mount.side, mount.u);
  if (!f) return;
  const at = (p: Vec2) => to(spotPoint(f, mount.side, p.x, p.y));
  for (const e of edgeSpans(m, it, mount)) {
    const own = typed[e.key];
    const write = !!own && field === e.key;
    paintSpan(ctx, at(e.a), at(e.b), write ? `${own} ↵` : String(Math.round(e.mm)), write);
  }
}

function paintGuides(ctx: Ctx, to: Project, p: PlacePlan) {
  if (p.mount.kind !== 'face') return;
  const { host, side, u } = p.mount;
  const f = faceFrame(p.model, host, side, u);
  if (!f) return;
  const pts = f.rings.flat();
  const range = (k: 'x' | 'y') =>
    [Math.min(...pts.map((q) => q[k])), Math.max(...pts.map((q) => q[k]))] as const;
  const at = (x: number, y: number) => to(spotPoint(f, side, x, y));
  ctx.save();
  ctx.strokeStyle = AUX;
  ctx.setLineDash([6, 4]);
  for (const g of p.guides) {
    const [a, b] = range(g.axis === 'u' ? 'y' : 'x');
    if (g.axis === 'u') seg(ctx, at(g.at, a), at(g.at, b));
    else seg(ctx, at(a, g.at), at(b, g.at));
  }
  ctx.restore();
}

/** Výška sedu od podlahy, u opěráku výška panelu. */
export function paintLevel(ctx: Ctx, to: Project, m: Model, it: Item, typed?: string) {
  const mount = it.mount;
  const g = itemOnScreen(m, it, to);
  if (!g || mount?.kind !== 'between') return;
  const pts = [...g.front, ...g.back];
  const [x, top] = [Math.min(...pts.map((p) => p.x)) + 24, Math.min(...pts.map((p) => p.y))];
  const floor = to({ ...it.point, z: m.storeys[it.storeyId]?.elevation ?? 0 }).y;
  const text = typed ? `${typed} ↵` : String(Math.round(mount.level));
  if (mount.pose === 'seat') return paintSpan(ctx, { x, y: top }, { x, y: floor }, text, !!typed);
  const low = Math.max(...pts.map((p) => p.y));
  paintSpan(ctx, { x, y: low }, { x, y: floor }, text, !!typed);
}

/** Náhled nástroje; vrací, jestli něco nakreslil (pro testy). */
export function paintPlace(ctx: Ctx, to: Project, s: Session, id: Id): { readonly mount: unknown } | null {
  const st = placeStateOf(id);
  if (st?.t.job) return paintJob(ctx, to, s, id);
  const p = placePlan(s, id);
  if (!st || !p) return null;
  const { mount, item, model } = p;
  if (mount.kind === 'face') paintFace(ctx, to, model, mount, mount.u);
  paintItem(ctx, to, model, item, p.problem ? 'nejde' : 'duch');
  if (mount.kind === 'between') paintLevel(ctx, to, model, item, st.typed.left);
  else {
    paintGuides(ctx, to, p);
    paintEdges(ctx, to, model, item, mount, st.typed, st.field);
  }
  const g = itemOnScreen(model, item, to);
  const [a, , b] = g?.front ?? [];
  const mid = a && b && { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (mid && p.label) drawSnapMarker(ctx, mid, p.label);
  if (mid && p.problem) {
    ctx.fillStyle = FLASH;
    ctx.font = `${uiPx(12)}px system-ui, sans-serif`;
    ctx.fillText(p.problem, mid.x + 10, mid.y - 10);
  }
  return p;
}
