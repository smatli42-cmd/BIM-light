// Kus desky v náhledu předmětu s osazením (uživatel 2026-12-22): zepředu a z boku v řezu, aby byl vidět otvor, shora
// obrys s otvorem. Tlumená barva z motivu – předmět je hlavní. V editoru klik deskou projde na díl.
import type { PreviewCounter, TemplateView } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { StageBounds, StageMap } from './stage-place.ts';
import '../../styles/seated-preview.css';

const f = (v: number) => Math.round(v * 100) / 100;

/** Obálka pohledu i s deskou. */
export function withCounter(b: StageBounds, c: PreviewCounter | null, view: TemplateView): StageBounds {
  if (!c) return b;
  const pts =
    view === 'plan'
      ? c.polygons.flatMap((p) => p.outer)
      : c[view].flatMap((r) => [
          { x: r.lo, y: c.z0 },
          { x: r.hi, y: c.z1 },
        ]);
  return {
    x0: Math.min(b.x0, ...pts.map((p) => p.x)),
    x1: Math.max(b.x1, ...pts.map((p) => p.x)),
    y0: Math.min(b.y0, ...pts.map((p) => p.y)),
    y1: Math.max(b.y1, ...pts.map((p) => p.y)),
  };
}

function path(c: PreviewCounter, view: TemplateView, m: StageMap): string {
  const rings =
    view === 'plan'
      ? c.polygons.flatMap((p) => [p.outer, ...p.holes])
      : c[view].map((r) => [
          { x: r.lo, y: c.z0 },
          { x: r.hi, y: c.z0 },
          { x: r.hi, y: c.z1 },
          { x: r.lo, y: c.z1 },
        ]);
  return rings.map((r) => `M${r.map((p) => `${f(m.x(p.x))} ${f(m.y(p.y))}`).join('L')}Z`).join('');
}

/** Deska kolem kresby předmětu: shora je pod ním (u osazení pod desku nad ním), v řezu před ním. */
export function CounterShape(p: {
  counter: PreviewCounter | null;
  view: TemplateView;
  map: StageMap;
  children: ComponentChildren;
}) {
  const { counter: c, view, map } = p;
  const under = view === 'plan' && c?.kind !== 'under';
  const slab = c && (
    <path
      class={`seat-slab${view === 'plan' ? ' plan' : ''}`}
      data-testid="seat-slab"
      data-kind={c.kind}
      fill-rule="evenodd"
      d={path(c, view, map)}
    />
  );
  return (
    <>
      {under && slab}
      {p.children}
      {!under && slab}
    </>
  );
}
