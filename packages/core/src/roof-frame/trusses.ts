// Plné vazby generátoru krovu (pokyn uživatele 2026-11-29 – schéma krovu, který bude dělat jako první:
// stojatá stolice se dvěma vaznicemi): u každého hřebene se dvěma rovinami dvě středové vaznice (horní líc
// pod krokvemi ve výšce `purlinHeight`), v plných vazbách po rozteči `trussSpacing` sloupky pod vaznicemi,
// vzpěry od paty sloupku šikmo ven pod dolní kleštiny, pásky od sloupku k vaznici (truss-braces.ts), dolní kleštiny (párové po bocích sloupku, od krokve
// ke sloupku), horní kleštiny (párové, krokev – krokev nad vaznicemi) a hambalek mezi hlavami sloupků.
// Spoje jsou zakončení „k prvku“ (sloupek k vaznici, vzpěra ke sloupku, hambalek ke sloupkům).
import type { Vec2 } from '../geometry/index.ts';
import type { RoofLine } from '../roof/lines.ts';
import { lineKey, section, type FrameCtx, type MemberSpec } from './spec.ts';
import { trussBraces } from './truss-braces.ts';
import { trussSettings } from './truss-settings.ts';
import { at, DEG, pairAcross, pt, shift, type Side, type TrussAt } from './truss-geom.ts';
import { lyingSide } from './truss-lying.ts';

/**
 * Natočení sloupku podle hřebene `d` (RD-105): v domě natočeném o obecný úhel stojí sloupek rovnoběžně
 * s vaznicí. U hřebene podél osy x nebo y zůstává 0.
 */
function postRotation(d: Vec2): number {
  const deg = (Math.atan2(d.y, d.x) * 180) / Math.PI;
  return Math.round((deg - 90 * Math.round(deg / 90)) * 100) / 100 + 0;
}

/** Sloupek, dolní kleštiny a vzpěra na jedné straně vazby; null = rovina v těchto výškách není. */
function sideMembers(c: TrussAt, s: Side): { post: MemberSpec; rest: MemberSpec[] } | null {
  const { ctx, q, d, key, e0, zp, zl, room } = c;
  const t = trussSettings(ctx.s);
  const [rafter, purlin] = [section(ctx, ctx.s.rafterTypeId), section(ctx, ctx.s.purlinTypeId)];
  const [post, collar] = [section(ctx, t.postTypeId), section(ctx, ctx.s.collarTypeId)];
  const tp = at(ctx, s.e, q, s.out, zp, 0);
  const to = at(ctx, s.e, q, s.out, zl, rafter.height * Math.sqrt(1 + s.e.tan * s.e.tan));
  if (tp === null || to === null || to <= tp + post.width) return null;
  const pk = `${key}t${s.tag}`;
  const rest: MemberSpec[] = [];
  const base = { vAlign: 'center' as const, hAlign: 'center' as const };
  if (t.lowerCollars) {
    const angle = 90 - Math.atan(s.e.tan) * DEG;
    const off = post.width / 2 + collar.width / 2;
    [off, -off].forEach((k, i) =>
      rest.push({
        ...base,
        key: `${key}k${s.tag}${i ? 'L' : 'R'}`,
        role: 'collar',
        typeId: ctx.s.collarTypeId,
        start: shift(pt(q, s.out, to, zl), d, k),
        end: shift(pt(q, s.out, tp - post.width / 2 - 100, zl), d, k),
        startCut: { kind: 'angle', angle },
      }),
    );
  }
  if (t.struts)
    rest.push({
      ...base,
      key: `${key}s${s.tag}`,
      role: 'strut',
      typeId: ctx.fixed.strut,
      start: pt(q, s.out, tp, e0 + 150),
      end: pt(q, s.out, to - 250, zl - collar.height / 2),
      startCut: { kind: 'to', key: pk },
    });
  const postSpec: MemberSpec = {
    ...base,
    key: pk,
    role: 'post',
    typeId: t.postTypeId,
    rotation: postRotation(d),
    start: pt(q, s.out, tp, e0),
    end: pt(q, s.out, tp, zp - purlin.height),
    endCut: { kind: 'to', key: `ps${s.tag}${key.split('|')[0]}` },
  };
  rest.push(...trussBraces(ctx, postSpec, d, room, `ps${s.tag}${key.split('|')[0]}`));
  return { post: postSpec, rest };
}

/** Jedna plná vazba ve stanici q na hřebeni (směr hřebene d). */
function truss(
  ctx: FrameCtx,
  at: { readonly q: Vec2; readonly room: readonly [number, number] },
  d: Vec2,
  sides: readonly Side[],
  key: string,
): MemberSpec[] {
  const t = trussSettings(ctx.s);
  const e0 = ctx.model.storeys[ctx.roof.storeyId]?.elevation ?? 0;
  const { q, room } = at;
  const c: TrussAt = { ctx, q, d, key, e0, zp: e0 + t.purlinHeight, zl: e0 + t.lowerCollarHeight, room };
  const lying = t.trussKind === 'lying';
  const parts = sides.flatMap((s) => (lying ? lyingSide(c, s) : sideMembers(c, s)) ?? []);
  const out = parts.flatMap((p) => [p.post, ...p.rest]);
  const [pa, pb] = parts.map((p) => p.post);
  if (pa && pb && t.collarBeam) {
    const purlin = section(ctx, ctx.s.purlinTypeId);
    const z = c.zp - purlin.height - section(ctx, ctx.fixed.collarBeam).height / 2;
    out.push({
      key: `${key}b`,
      role: 'collarBeam',
      typeId: ctx.fixed.collarBeam,
      start: { ...pa.end, z },
      end: { ...pb.end, z },
      vAlign: 'center',
      hAlign: 'center',
      startCut: { kind: 'to', key: pa.key },
      endCut: { kind: 'to', key: pb.key },
    });
  }
  const collar = section(ctx, ctx.s.collarTypeId);
  if (sides.length !== 2) return out;
  if (t.upperCollars) {
    const rafter = section(ctx, ctx.s.rafterTypeId);
    out.push(...pairAcross(c, sides, c.zp + collar.height / 2, rafter.width, 'u'));
  }
  // Ležatá stolice: dolní kleštiny přes celé rozpětí (krokev – krokev) po bocích šikmých sloupků.
  if (lying && t.lowerCollars) out.push(...pairAcross(c, sides, c.zl, section(ctx, t.postTypeId).width, 'k'));
  return out;
}

/** Středové vaznice (horní líc pod krokvemi ve výšce purlinHeight) po celé délce hřebene. */
function purlins(ctx: FrameCtx, l: RoofLine, sides: readonly Side[], lk: string): MemberSpec[] {
  const zp = (ctx.model.storeys[ctx.roof.storeyId]?.elevation ?? 0) + trussSettings(ctx.s).purlinHeight;
  return sides.flatMap((s) => {
    const [ta, tb] = [at(ctx, s.e, l.a, s.out, zp, 0), at(ctx, s.e, l.b, s.out, zp, 0)];
    if (ta === null || tb === null || ta <= 0) return [];
    return [
      {
        key: `ps${s.tag}${lk}`,
        role: 'purlin' as const,
        typeId: ctx.s.purlinTypeId,
        start: pt(l.a, s.out, ta, zp),
        end: pt(l.b, s.out, tb, zp),
        vAlign: 'top' as const,
        hAlign: 'center' as const,
      },
    ];
  });
}

export function trussMembers(ctx: FrameCtx): MemberSpec[] {
  const t = trussSettings(ctx.s);
  if (!t.trusses) return [];
  return ctx.g.lines.flatMap((l) => {
    if (l.kind !== 'ridge' || l.planes.length !== 2) return [];
    const len = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
    if (len < 1000) return [];
    const d = { x: (l.b.x - l.a.x) / len, y: (l.b.y - l.a.y) / len };
    const sides: Side[] = l.planes.flatMap((i, k) => {
      const e = ctx.g.edges[i];
      return e ? [{ e, out: { x: -e.n.x, y: -e.n.y }, tag: k ? 'B' : 'A' }] : [];
    });
    const lk = lineKey('', l);
    const n = Math.max(2, Math.ceil(len / t.trussSpacing));
    const stations = Array.from({ length: n - 1 }, (_, i) => ((i + 1) * len) / n);
    return [
      ...purlins(ctx, l, sides, lk),
      ...stations.flatMap((s, i) =>
        truss(
          ctx,
          { q: { x: l.a.x + d.x * s, y: l.a.y + d.y * s }, room: [s, len - s] },
          d,
          sides,
          `${lk}|v${i}`,
        ),
      ),
    ];
  });
}
