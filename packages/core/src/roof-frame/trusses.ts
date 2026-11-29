// Plné vazby generátoru krovu (pokyn uživatele 2026-11-29 – schéma krovu, který bude dělat jako první:
// stojatá stolice se dvěma vaznicemi): u každého hřebene se dvěma rovinami dvě středové vaznice (horní líc
// pod krokvemi ve výšce `purlinHeight`), v plných vazbách po rozteči `trussSpacing` sloupky pod vaznicemi,
// vzpěry od paty sloupku šikmo ven pod dolní kleštiny, dolní kleštiny (párové po bocích sloupku, od krokve
// ke sloupku), horní kleštiny (párové, krokev – krokev nad vaznicemi) a hambalek mezi hlavami sloupků.
// Spoje jsou zakončení „k prvku“ (sloupek k vaznici, vzpěra ke sloupku, hambalek ke sloupkům).
import { dot, type Vec2 } from '../geometry/index.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { RoofLine } from '../roof/lines.ts';
import { DEFAULT_BEAM_TYPE } from '../beam/library.ts';
import { lineKey, section, type FrameCtx, type MemberSpec, type P3 } from './spec.ts';
import { trussSettings } from './truss-settings.ts';

const DEG = 180 / Math.PI;

/** Parametr τ podél přímky base + dir·τ, kde rovina e (posunutá o `lift` nahoru) dosáhne výšky z. */
function at(ctx: FrameCtx, e: EdgeLine, base: Vec2, dir: Vec2, z: number, up: number): number | null {
  const dn = dot(e.n, dir);
  if (e.tan < 1e-6 || Math.abs(dn) < 1e-6) return null;
  const k = e.c + (z - ctx.g.refZ - e.lift - up) / e.tan;
  return (k - dot(e.n, base)) / dn;
}

const pt = (b: Vec2, d: Vec2, t: number, z: number): P3 => ({ x: b.x + d.x * t, y: b.y + d.y * t, z });
const shift = (p: P3, d: Vec2, k: number): P3 => ({ x: p.x + d.x * k, y: p.y + d.y * k, z: p.z });

interface Side {
  readonly e: EdgeLine;
  /** Směr od hřebene k okapu v půdorysu. */
  readonly out: Vec2;
  readonly tag: string;
}

/** Jedna plná vazba ve stanici q na hřebeni (směr hřebene d). */
function truss(ctx: FrameCtx, q: Vec2, d: Vec2, sides: readonly Side[], key: string): MemberSpec[] {
  const t = trussSettings(ctx.s);
  const e0 = ctx.model.storeys[ctx.roof.storeyId]?.elevation ?? 0;
  const [rafter, purlin] = [section(ctx, ctx.s.rafterTypeId), section(ctx, ctx.s.purlinTypeId)];
  const [post, collar, beam] = [
    section(ctx, t.postTypeId),
    section(ctx, ctx.s.collarTypeId),
    section(ctx, DEFAULT_BEAM_TYPE.collarBeam),
  ];
  const sec = (e: EdgeLine) => rafter.height * Math.sqrt(1 + e.tan * e.tan);
  const zp = e0 + t.purlinHeight;
  const zl = e0 + t.lowerCollarHeight;
  const out: MemberSpec[] = [];
  const posts: string[] = [];
  const pair = (w: number) => [w / 2 + collar.width / 2, -(w / 2 + collar.width / 2)];
  for (const s of sides) {
    const tp = at(ctx, s.e, q, s.out, zp, 0);
    const to = at(ctx, s.e, q, s.out, zl, sec(s.e));
    if (tp === null || to === null || to <= tp + post.width) continue;
    const pk = `${key}t${s.tag}`;
    posts.push(pk);
    const foot = pt(q, s.out, tp, e0);
    out.push({
      key: pk,
      role: 'post',
      typeId: t.postTypeId,
      start: foot,
      end: pt(q, s.out, tp, zp - purlin.height),
      vAlign: 'center',
      hAlign: 'center',
      endCut: { kind: 'to', key: `ps${s.tag}${key.split('|')[0]}` },
    });
    if (t.lowerCollars) {
      const angle = 90 - Math.atan(s.e.tan) * DEG;
      pair(post.width).forEach((k, i) =>
        out.push({
          key: `${key}k${s.tag}${i ? 'L' : 'R'}`,
          role: 'collar',
          typeId: ctx.s.collarTypeId,
          start: shift(pt(q, s.out, to, zl), d, k),
          end: shift(pt(q, s.out, tp - post.width / 2 - 100, zl), d, k),
          vAlign: 'center',
          hAlign: 'center',
          startCut: { kind: 'angle', angle },
        }),
      );
    }
    if (t.struts)
      out.push({
        key: `${key}s${s.tag}`,
        role: 'strut',
        typeId: DEFAULT_BEAM_TYPE.strut,
        start: pt(q, s.out, tp, e0 + 150),
        end: pt(q, s.out, to - 250, zl - collar.height / 2),
        vAlign: 'center',
        hAlign: 'center',
        startCut: { kind: 'to', key: pk },
      });
  }
  if (posts.length === 2 && t.collarBeam) {
    const [a, b] = posts.map((k) => out.find((m) => m.key === k)?.end) as [P3, P3];
    const z = zp - purlin.height - beam.height / 2;
    out.push({
      key: `${key}b`,
      role: 'collarBeam',
      typeId: DEFAULT_BEAM_TYPE.collarBeam,
      start: { ...a, z },
      end: { ...b, z },
      vAlign: 'center',
      hAlign: 'center',
      startCut: { kind: 'to', key: posts[0] as string },
      endCut: { kind: 'to', key: posts[1] as string },
    });
  }
  if (sides.length === 2 && t.upperCollars) out.push(...upper(ctx, q, d, sides, key, zp + collar.height / 2));
  return out;
}

/** Horní kleštiny (párové) přes obě roviny nad vaznicemi – od horního líce krokví k hornímu líci krokví. */
function upper(
  ctx: FrameCtx,
  q: Vec2,
  d: Vec2,
  sides: readonly Side[],
  key: string,
  z: number,
): MemberSpec[] {
  const rafter = section(ctx, ctx.s.rafterTypeId);
  const collar = section(ctx, ctx.s.collarTypeId);
  const ends = sides.map((s) => {
    const sec = rafter.height * Math.sqrt(1 + s.e.tan * s.e.tan);
    const t = at(ctx, s.e, q, s.out, z, sec);
    return t === null ? null : { p: pt(q, s.out, t, z), angle: 90 - Math.atan(s.e.tan) * DEG };
  });
  const [a, b] = ends;
  if (!a || !b) return [];
  const k = rafter.width / 2 + collar.width / 2;
  return [k, -k].map((off, i) => ({
    key: `${key}u${i ? 'L' : 'R'}`,
    role: 'collar' as const,
    typeId: ctx.s.collarTypeId,
    start: shift(a.p, d, off),
    end: shift(b.p, d, off),
    vAlign: 'center' as const,
    hAlign: 'center' as const,
    startCut: { kind: 'angle' as const, angle: a.angle },
    endCut: { kind: 'angle' as const, angle: -b.angle },
  }));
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
        truss(ctx, { x: l.a.x + d.x * s, y: l.a.y + d.y * s }, d, sides, `${lk}|v${i}`),
      ),
    ];
  });
}
