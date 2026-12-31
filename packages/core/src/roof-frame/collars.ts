// Kleštiny a vazné trámy generátoru (S4b): u každé krokve okap → hřeben vodorovný trám ve výšce osy
// `collarHeight` nad podlažím, po půdorysné přímce krokve přes hřeben k protější rovině. Konce leží na
// horním líci krokví (rovina střechy posunutá o výšku krokve) a jsou seříznuté rovnoběžně se střechou.
// Kleštiny jsou párové po obou bocích krokve, vazný trám je jeden v ose krokve. Stejná přímka z protější
// roviny se nevytvoří dvakrát. Pár, který by u protější roviny končil v otvoru, se vynechá celý.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import { rafterCutAt } from './collar-holes.ts';
import { planeHoles } from './trimmers.ts';
import { MIN_MEMBER } from './types.ts';
import type { CommonRafter } from './rafters.ts';
import { insidePoly, section, type FrameCtx, type MemberSpec } from './spec.ts';

const DEG = 180 / Math.PI;

/** Parametr podél přímky `base + dir·τ`, kde horní líc krokví roviny hrany e dosáhne výšky z. */
function reach(ctx: FrameCtx, e: EdgeLine, base: Vec2, dir: Vec2, z: number, h: number): number | null {
  const sec = Math.sqrt(1 + e.tan * e.tan);
  if (e.tan < 1e-6) return null;
  const k = e.c + (z - ctx.g.refZ - e.lift - h * sec) / e.tan;
  const dn = dot(e.n, dir);
  return Math.abs(dn) < 1e-6 ? null : (k - dot(e.n, base)) / dn;
}

interface Span {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly angleA: number;
  readonly angleB: number;
}

/** Půdorysné konce kleštiny u krokve `r` (null = protější rovina ve výšce není). */
function span(
  ctx: FrameCtx,
  r: CommonRafter,
  z: number,
  { width: w, height: h }: { width: number; height: number },
): Span | null {
  const { e, n } = { e: r.edge, n: r.edge.n };
  const base = { x: e.d.x * r.s, y: e.d.y * r.s };
  const ti = reach(ctx, e, base, n, z, h);
  const j = r.ridge.planes.find((x) => x !== r.plane.edge);
  const ej = j === undefined ? undefined : ctx.g.edges[j];
  const pj = ctx.g.planes.find((p) => p.edge === j);
  if (ti === null || !ej || !pj || ti < r.t0 || ti > r.t1) return null;
  const tj = reach(ctx, ej, base, n, z, h);
  if (tj === null || tj - ti < MIN_MEMBER) return null;
  const b = { x: base.x + n.x * tj, y: base.y + n.y * tj };
  if (!insidePoly(b, pj.polygon)) return null;
  // Protější krokev přerušil otvor (vikýř, okno): kleština by visela ve vzduchu (návrhy A16).
  if (rafterCutAt(planeHoles(ctx, pj, ej), ej, b, w)) return null;
  const a = { x: base.x + n.x * ti, y: base.y + n.y * ti };
  return { a, b, angleA: 90 - Math.atan(e.tan) * DEG, angleB: -(90 - Math.atan(ej.tan) * DEG) };
}

export function collarMembers(ctx: FrameCtx, common: readonly CommonRafter[]): MemberSpec[] {
  const { s } = ctx;
  if (!s.collars) return [];
  const e0 = ctx.model.storeys[ctx.roof.storeyId]?.elevation ?? 0;
  const z = e0 + s.collarHeight;
  const rw = section(ctx, s.rafterTypeId);
  const seen = new Set<string>();
  const out: MemberSpec[] = [];
  for (const r of common) {
    const sp = span(ctx, r, z, rw);
    if (!sp) continue;
    const mid = `${Math.round((sp.a.x + sp.b.x) / 20)}:${Math.round((sp.a.y + sp.b.y) / 20)}`;
    if (seen.has(mid)) continue;
    seen.add(mid);
    const sides: [string, number, 'left' | 'center' | 'right'][] =
      s.collarKind === 'pair'
        ? [
            ['R', rw.width / 2, 'left'],
            ['L', -rw.width / 2, 'right'],
          ]
        : [['', 0, 'center']];
    for (const [suffix, off, hAlign] of sides) {
      const d = { x: r.edge.d.x * off, y: r.edge.d.y * off };
      out.push({
        key: `c${r.key.slice(1)}${suffix}`,
        role: 'collar',
        typeId: s.collarTypeId,
        start: { x: sp.a.x + d.x, y: sp.a.y + d.y, z },
        end: { x: sp.b.x + d.x, y: sp.b.y + d.y, z },
        vAlign: 'center',
        hAlign,
        startCut: { kind: 'angle', angle: sp.angleA },
        endCut: { kind: 'angle', angle: sp.angleB },
      });
    }
  }
  return out;
}
