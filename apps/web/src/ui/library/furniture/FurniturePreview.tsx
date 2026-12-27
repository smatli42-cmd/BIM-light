// Náhled kusu na dlaždici okna Knihovna › Nábytek (maketa docs/maketa-moje-atypy.md bod 1 a 4): „3D“ = kosoúhlý
// pohled (hloubka šikmo vpravo nahoru), „Pohled“ = zepředu. Čísla dá jádro (atypEntryPreview), barvy jen
// proměnné z theme.css (třídy fp-* ve styles/library-furniture.css).
import { atypEntryPreview, type AtypEntry, type Model, type PreviewPiece } from '@bim-light/core';
import type { FurnitureView } from '../../../session/furniture-library-state.ts';

/** Kosoúhlé promítání: hloubka zkrácená na polovinu pod 30°. */
const K = 0.5;
const CX = K * Math.cos(Math.PI / 6);
const CY = K * Math.sin(Math.PI / 6);

type P = readonly [number, number];
const pt = (x: number, y: number, z: number, oblique: boolean): P =>
  oblique ? [x + y * CX, -z - y * CY] : [x, -z];
const poly = (ps: readonly P[]) => ps.map((p) => p.join(',')).join(' ');

type At = (x: number, z: number) => P;
type Rect = { x0: number; z0: number; x1: number; z1: number };

/** Úchytky jako v maketě: zásuvka vodorovná nahoře uprostřed, dvířka svislé u středové spáry. */
function handles(i: number, r: Rect, front: string, n: number, at: At) {
  const line = (k: string, a: P, b: P) => <polyline key={k} class="fp-handle" points={poly([a, b])} />;
  const w = r.x1 - r.x0;
  const hz = r.z1 - r.z0;
  const xm = (r.x0 + r.x1) / 2;
  if (front === 'drawers') {
    const dz = hz / n;
    return Array.from({ length: n }, (_, k) => {
      const z = r.z0 + dz * (k + 1) - Math.min(60, dz * 0.25);
      return line(`h${i}-${k}`, at(xm - w * 0.15, z), at(xm + w * 0.15, z));
    });
  }
  if (front !== 'doors') return [];
  const z0 = r.z1 - hz * 0.1;
  const z1 = z0 - Math.min(160, hz * 0.2);
  const g = Math.min(50, w * 0.06);
  return [line(`h${i}a`, at(xm - g, z0), at(xm - g, z1)), line(`h${i}b`, at(xm + g, z0), at(xm + g, z1))];
}

/** Čelo: přihrádky (dvířka, zásuvky) a příčky; bez rozvržení jedna plocha. */
function Front({ p, oblique }: { p: PreviewPiece; oblique: boolean }) {
  const at = (x: number, z: number) => pt(p.x + x, p.y, p.z + z, oblique);
  const rect = (x0: number, z0: number, x1: number, z1: number) =>
    poly([at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)]);
  const out = [<polygon key="f" class="fp-front" points={rect(0, 0, p.w, p.h)} />];
  p.spaces.forEach(({ rect: r, panel }, i) => {
    if (panel.front === 'none') return;
    out.push(<polygon key={`s${i}`} class="fp-panel" points={rect(r.x0, r.z0, r.x1, r.z1)} />);
    const n = panel.front === 'drawers' ? (panel.drawers ?? 3) : panel.front === 'doors' ? 2 : 0;
    const dz = (r.z1 - r.z0) / Math.max(n, 1);
    for (let k = 1; panel.front === 'drawers' && k < n; k++)
      out.push(
        <polyline
          key={`d${i}-${k}`}
          class="fp-line"
          points={poly([at(r.x0, r.z0 + dz * k), at(r.x1, r.z0 + dz * k)])}
        />,
      );
    if (panel.front === 'doors') {
      const xm = (r.x0 + r.x1) / 2;
      out.push(<polyline key={`m${i}`} class="fp-line" points={poly([at(xm, r.z0), at(xm, r.z1)])} />);
    }
    out.push(...handles(i, r, panel.front, n, at));
  });
  p.bars.forEach((r, i) =>
    out.push(<polygon key={`b${i}`} class="fp-bar" points={rect(r.x0, r.z0, r.x1, r.z1)} />),
  );
  return <>{out}</>;
}

/** Kus pod šikminou: viditelné plochy jeho dílců. */
const Sloped = ({ p, oblique }: { p: PreviewPiece; oblique: boolean }) => (
  <g data-testid="fp-sloped">
    {p.faces
      ?.filter((x) => oblique || x.kind === 'front')
      .map((x, i) => (
        <polygon
          key={i}
          class={`fp-${x.kind}`}
          points={poly(x.points.map((q) => pt(q.x, q.y, q.z, oblique)))}
        />
      ))}
  </g>
);

function Piece({ p, oblique, hot }: { p: PreviewPiece; oblique: boolean; hot?: boolean }) {
  if (p.faces) return <Sloped p={p} oblique={oblique} />;
  const q = (x: number, y: number, z: number) => pt(p.x + x, p.y + y, p.z + z, oblique);
  return (
    <g class={hot ? 'fp-changed' : undefined}>
      {oblique && (
        <>
          <polygon
            class="fp-side"
            points={poly([q(p.w, 0, 0), q(p.w, p.d, 0), q(p.w, p.d, p.h), q(p.w, 0, p.h)])}
          />
          <polygon
            class="fp-top"
            points={poly([q(0, 0, p.h), q(p.w, 0, p.h), q(p.w, p.d, p.h), q(0, p.d, p.h)])}
          />
        </>
      )}
      <Front p={p} oblique={oblique} />
    </g>
  );
}

/** Obálka všech kusů v promítnutí (viewBox s okrajem). */
function box(ps: readonly PreviewPiece[], oblique: boolean): string {
  const all = ps.flatMap((p) => [pt(p.x, p.y, p.z, oblique), pt(p.x + p.w, p.y + p.d, p.z + p.h, oblique)]);
  const xs = all.map((a) => a[0]);
  const ys = all.map((a) => a[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 || 1;
  const h = Math.max(...ys) - y0 || 1;
  const m = Math.max(w, h) * 0.06;
  return `${x0 - m} ${y0 - m} ${w + 2 * m} ${h + 2 * m}`;
}

/** Malířovo pořadí: odzadu dopředu, zleva doprava, zdola nahoru (sokl za čely se nepřekreslí přes skříňky). */
const paintOrder = (a: PreviewPiece, b: PreviewPiece) => b.y - a.y || a.x - b.x || a.z - b.z;

interface PreviewProps {
  entry: AtypEntry;
  view: FurnitureView;
  /** Indexy kusů (pořadí atypEntryPreview) zvýrazněné oranžově – dialog Co se změní (A5b-2). */
  changed?: readonly number[];
  /** Projekt, ve kterém kusy stojí: kus pod šikminou se ukáže seříznutý. */
  model?: Model;
}

export function FurniturePreview({ entry, view, changed = [], model }: PreviewProps) {
  const oblique = view === '3d';
  const ps = atypEntryPreview(entry, model);
  const hot = new Set(changed.map((i) => ps[i]));
  if (!ps.length) return null;
  return (
    <svg
      class="fp"
      viewBox={box(ps, oblique)}
      preserveAspectRatio="xMidYMid meet"
      data-testid="lib-furniture-preview"
    >
      {[...ps].sort(paintOrder).map((p, i) => (
        <Piece key={i} p={p} oblique={oblique} hot={hot.has(p)} />
      ))}
    </svg>
  );
}
