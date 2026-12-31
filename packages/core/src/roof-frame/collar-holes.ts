// Kleština u otvoru ve střeše (návrhy 30. 12., A16): krokev, kterou vikýř přerušil, v otvoru není, takže se
// k ní kleština nemá jak připojit. Generátor celý pár vynechá; zamčenou nechá a kontrola modelu na ni upozorní.
import type { Beam, BeamPoint } from '../beam/types.ts';
import type { CheckIssue } from '../check/walls.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import { roofGeometry, type RoofPlane } from '../roof/planes.ts';
import { findRoof } from '../roof/queries.ts';
import { fixedTypes, knownSettings } from './fixed-types.ts';
import { frameBeams } from './generate.ts';
import { insidePoly, section, type FrameCtx } from './spec.ts';
import { holesAt, planeHoles, type PlaneHole } from './trimmers.ts';
import type { RoofFrame } from './types.ts';

/** Leží bod osy krokve (půdorys) v otvoru i s výměnami, které krokev ukončují? */
export function rafterCutAt(holes: readonly PlaneHole[], e: EdgeLine, q: Vec2, w: number): boolean {
  const t = dot(e.n, q);
  return holesAt(holes, dot(e.d, q), w).some((h) => t > h.t0 - w && t < h.t1 + w);
}

/** Průřez krokve: konec kleštiny se posuzuje jen v tloušťce krokví. */
interface RafterSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Končí trám v otvoru roviny p, dál než `side` od jeho bočních hran? Konec hluboko pod krokvemi (spodní kleština
 * plné vazby u sloupku) ke krokvi nepatří a otvor nad ním nevadí.
 */
function endsInHole(ctx: FrameCtx, p: RoofPlane, q: BeamPoint, r: RafterSize, side: number): boolean {
  const w = r.width;
  const e = ctx.g.edges[p.edge];
  if (!e || !insidePoly(q, p.polygon)) return false;
  const [s, t] = [dot(e.d, q), dot(e.n, q)];
  const depth = r.height * Math.sqrt(1 + e.tan * e.tan);
  const top = ctx.g.refZ + e.lift + depth + (t - e.c) * e.tan;
  if (q.z < top - 2 * depth) return false;
  return planeHoles(ctx, p, e).some(
    (h) => s > h.s0 + side && s < h.s1 - side && t > h.t0 - w && t < h.t1 + w,
  );
}

/**
 * Kleštiny `beams` krovu, které v modelu `m` končí v otvoru střechy. `beside`: kleština přiložená k celé krokvi na
 * kraji otvoru leží svou šířkou v otvoru, ale má se k čemu připojit – nepočítá se.
 */
function stranded(m: Model, f: RoofFrame, beams: readonly Beam[], beside = false): Beam[] {
  const roof = findRoof(m, f.roofId);
  if (!roof || !beams.length) return [];
  const s = knownSettings(m, f.settings);
  const ctx: FrameCtx = { model: m, roof, g: roofGeometry(m, roof), s, fixed: fixedTypes(m, roof.id) };
  const rafter = section(ctx, s.rafterTypeId);
  return beams.filter((b) => {
    const side = beside ? section(ctx, b.typeId).width + 1 : 1;
    return [b.start, b.end].some((q) => ctx.g.planes.some((p) => endsInHole(ctx, p, q, rafter, side)));
  });
}

const collars = (m: Model, f: RoofFrame) => frameBeams(m, f.id).filter((b) => b.role === 'collar');

/** Obě fošny páru mají stejný klíč až na stranu (`R` / `L`). */
const pairs = (beams: readonly Beam[]): Beam[][] => {
  const out = new Map<string, Beam[]>();
  for (const b of beams) {
    const key = (b.generator?.key ?? b.id).replace(/[RL]$/, '');
    out.set(key, [...(out.get(key) ?? []), b]);
  }
  return [...out.values()];
};

/** Kontrola modelu: kleština krovu (ruční nebo z krovu před přepočtem), která končí v otvoru. */
export function checkCollars(m: Model, storeyId?: Id): CheckIssue[] {
  return Object.values(m.roofFrames ?? {}).flatMap((f) => {
    if (storeyId && m.elements[f.roofId]?.storeyId !== storeyId) return [];
    return pairs(stranded(m, f, collars(m, f), true)).map((pair) => {
      const [{ start, end }] = pair as [Beam, ...Beam[]];
      return {
        kind: 'collarInHole' as const,
        wallIds: pair.map((b) => b.id),
        at: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
        message: 'Kleština končí v otvoru střechy, kde krokev není – smaž ji nebo ji zkrať k výměně',
      };
    });
  });
}

const count = (n: number) =>
  n === 1 ? '1 pár kleštin končil' : n < 5 ? `${n} páry kleštin končily` : `${n} párů kleštin končilo`;

/** Kolik párů kleštin přepočet krovu vynechal, protože končily v otvoru střechy. */
export function collarNotes(before: Model, after: Model): string[] {
  if (before.elements === after.elements) return [];
  return Object.values(after.roofFrames ?? {}).flatMap((f) => {
    const kept = new Set(f.removed);
    const gone = collars(before, f).filter(
      (b) => !after.elements[b.id] && !kept.has(b.generator?.key ?? '') && f.settings.collars,
    );
    const n = pairs(stranded(after, f, gone)).length;
    return n ? [`Krov: ${count(n)} v otvoru střechy, přepočet je vynechal.`] : [];
  });
}
