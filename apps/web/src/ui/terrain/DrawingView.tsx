// Výkres od geodeta v průvodci (maketa DX1–DX3): kolečko přibližuje, tažení posouvá, klik vybere nejasný bod nebo při
// ručním spojování bod a jeho výšku. Nic se nekreslí ani nemění v projektu.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { DrawingContent, SurveyResult, Vec2 } from '@bim-light/core';
import {
  coloursOf,
  paintDrawing,
  textBox,
  toPx,
  type DrawingLook,
  type DrawingShow,
} from './drawing-paint.ts';
import { edgeAt, paintEdges, type DrawnLine } from './edge-paint.ts';
import type { SurveyWork } from './survey-work.ts';
import { decideOf, issuesOf } from './survey-view.ts';
import { AnswerCard } from './SurveyIssues.tsx';
import { wheelZoomPlan } from '../../canvas/wheel.ts';

const mid = (list: readonly number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/** Kde bod zaměření leží ve výkresu. */
export function placeOf(d: DrawingContent, r: SurveyResult, index: number | null): Vec2 | null {
  if (index === null) return null;
  for (const [m, i] of r.ofMark) if (i === index) return d.marks[m] ?? null;
  for (const [t, i] of r.ofText) if (i === index) return d.texts[t] ?? null;
  return null;
}

/** Výchozí pohled: výšky čitelné, uprostřed body. */
function first(d: DrawingContent, r: SurveyResult, big: boolean): { k: number; c: Vec2 } {
  const at = d.marks.length ? d.marks : d.texts;
  const h = r.pairing?.height || 1;
  return { k: (big ? 22 : 17) / h, c: { x: mid(at.map((p) => p.x)), y: mid(at.map((p) => p.y)) } };
}

/** Nejbližší bod kresby nebo text výšky pod kurzorem. */
function hit(d: DrawingContent, r: SurveyResult, l: DrawingLook, x: number, y: number) {
  const roles = r.reading.layers ?? {};
  let mark = -1;
  let best = 14;
  d.marks.forEach((m, i) => {
    const [px, py] = toPx(l, m);
    const far = Math.hypot(px - x, py - y);
    if (roles[m.row] === 'points' && far < best) [mark, best] = [i, far];
  });
  const text = d.texts.findIndex((t) => {
    if (roles[t.row] !== 'heights') return false;
    const [cx, cy] = toPx(l, t);
    const a = (t.deg * Math.PI) / 180;
    const [dx, dy] = [x - cx, y - cy];
    const [u, v] = [dx * Math.cos(a) - dy * Math.sin(a) + cx, dx * Math.sin(a) + dy * Math.cos(a) + cy];
    const b = textBox(l, t);
    return u > b.x - 4 && u < b.x + b.w + 4 && Math.abs(v - b.y) < b.size * 0.6;
  });
  return { mark, text };
}

/** Terénní hrany nad výkresem, místa křížení a vybraná hrana. */
export interface ShownEdges {
  readonly lines: readonly DrawnLine[];
  readonly crossings: readonly Vec2[];
  readonly picked: string | null;
}

/** Pohled na celou hranu, nejvýš v měřítku makety. */
function edgeView(l: DrawnLine, [w, h]: readonly [number, number]) {
  const [xs, ys] = [l.at.map((p) => p.x), l.at.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(16.5, (w - 90) / (x1 - x0 || 1), (h - 90) / (y1 - y0 || 1));
  return { k: Math.max(0.5, k), c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } };
}

export function DrawingView(p: { w: SurveyWork; d: DrawingContent; r: SurveyResult; show: Omit<DrawingShow, 'focus' | 'joining'>; follow?: boolean; edges?: ShownEdges }) {
  const { w, d, r } = p;
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<readonly [number, number]>([600, 500]);
  const [view, setView] = useState(() => first(d, r, !!p.follow));
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const focus = p.follow ? placeOf(d, r, w.picked) : null;
  const look: DrawingLook = { ...view, w: size[0], h: size[1] };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  // Vybraný řádek ukáže místo; otázka leží vpravo od něj.
  useEffect(() => {
    if (focus) setView((v) => ({ ...v, c: { x: focus.x + (size[0] * 0.17) / v.k, y: focus.y } }));
  }, [focus?.x, focus?.y, size[0]]);
  const edge = p.edges?.lines.find((l) => l.r.line.id === p.edges?.picked);
  useEffect(() => {
    if (edge) setView(edgeView(edge, size));
  }, [edge?.r.line.id, size[0], size[1]]);
  useLayoutEffect(() => {
    const [el, dpr] = [canvas.current, window.devicePixelRatio || 1];
    const x = el?.getContext('2d');
    if (!el || !x) return;
    [el.width, el.height] = [size[0] * dpr, size[1] * dpr];
    x.scale(dpr, dpr);
    paintDrawing(x, look, coloursOf(el), d, r, { ...p.show, focus, joining: w.joining });
    if (p.edges) paintEdges(x, look, coloursOf(el), p.edges.lines, p.edges.crossings);
  });
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const b = (e.currentTarget as Element).getBoundingClientRect();
    const [mx, my] = [e.clientX - b.left - size[0] / 2, size[1] / 2 - (e.clientY - b.top)];
    const k = Math.min(400, Math.max(0.5, view.k * wheelZoomPlan(e)));
    const s = 1 / view.k - 1 / k;
    setView({ k, c: { x: view.c.x + mx * s, y: view.c.y + my * s } });
  };
  const click = (e: PointerEvent) => {
    const b = (e.currentTarget as Element).getBoundingClientRect();
    if (p.edges) {
      const id = edgeAt(look, p.edges.lines, e.clientX - b.left, e.clientY - b.top);
      return id === null ? undefined : w.pickEdge(id);
    }
    const got = hit(d, r, look, e.clientX - b.left, e.clientY - b.top);
    if (w.joining === -1) return got.mark >= 0 ? w.joinMark(got.mark) : undefined;
    if (w.joining !== null) return got.text >= 0 ? w.joinText(got.text) : got.mark >= 0 ? w.joinMark(got.mark) : undefined;
    const index = (got.mark >= 0 ? r.ofMark.get(got.mark) : r.ofText.get(got.text)) ?? -1;
    if (index >= 0 && w.asked.has(index)) [w.tab, w.picked] = ['issues', index];
    w.changed();
  };
  return (
    <div class="tw-drawing" ref={box} data-testid="survey-drawing" data-view={[view.k, view.c.x, view.c.y].join(' ')}>
      <canvas
        ref={canvas}
        aria-label="Výkres od geodeta"
        class={w.joining === null ? '' : 'join'}
        onWheel={wheel}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          const g = drag.current;
          if (!g || (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4)) return;
          const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
          drag.current = { x: e.clientX, y: e.clientY, moved: true };
          setView((v) => ({ ...v, c: { x: v.c.x - dx / v.k, y: v.c.y + dy / v.k } }));
        }}
        onPointerUp={(e) => {
          const g = drag.current;
          drag.current = null;
          if (g && !g.moved && e.button === 0) click(e);
        }}
      />
      {p.follow && focus && w.picked !== null && <Pop w={w} at={toPx(look, focus)} />}
    </div>
  );
} // prettier-ignore

/** Otázka vedle vybraného bodu. */
function Pop({ w, at }: { w: SurveyWork; at: readonly [number, number] }) {
  const issue = issuesOf(w, true).find((i) => i.index === w.picked);
  if (!issue || w.joining !== null) return null;
  return (
    <div class="tw-pop" style={{ left: `${at[0] + 164}px`, top: `${at[1]}px` }}>
      <AnswerCard key={issue.index} issue={issue} decide={decideOf(w)} />
    </div>
  );
}
