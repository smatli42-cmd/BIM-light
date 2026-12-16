// Dotazy pro AI i náhled nástrojů Prodloužit / Oříznout: kam se konec prodlouží a co se ořízne, beze změny
// modelu (pravidla-interakce: Prodloužit a oříznout).
import type { PathEnd, Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { S, type JsonSchema } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { beamExtendHit } from '../commands/beam/extend.ts';
import { wallExtendHit, wallTrimPlan } from '../commands/wall/extend-trim.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';
import { draftExtendTarget, draftTrimPlan } from '../commands/draft/extend-trim.ts';
import { draftExtendPiece } from '../drafting/trim.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });
const IDS: JsonSchema = { type: 'array', items: S.id, description: 'jen tyto prvky jsou hranice' };

function element(m: Model, id: Id) {
  return m.elements[id] ?? fail('not-found', `Prvek ${id} neexistuje`);
}

export const elementExtendTarget = defineQuery<
  { elementId: Id; end?: PathEnd; point?: Vec2; boundaryIds?: Id[] },
  unknown
>({
  name: 'element.extendTarget',
  label: 'Kam se prodlouží',
  description:
    'Kam by element.extend prodloužil konec stěny nebo trámu: end (konec), targetId (hranice), point (nový ' +
    'konec, mm), distance (o kolik, mm); u 2D kresby added = nový kus. null = prodloužení nic neprotne. Konec = end, nebo bližší k point.',
  group: 'Úpravy',
  params: S.object(
    { elementId: S.id, end: S.enumOf(['start', 'end'], 'konec'), point: S.point, boundaryIds: IDS },
    ['elementId'],
  ),
  run(m, p) {
    const pick = { ...(p.end && { end: p.end }), ...(p.point && { point: p.point }) };
    const draft = m.drafts[p.elementId];
    const el = draft ? null : element(m, p.elementId);
    const hit = draft
      ? draftExtendTarget(m, draft, pick, p.boundaryIds)
      : el?.category === 'wall'
        ? wallExtendHit(m, el, pick, p.boundaryIds)
        : el?.category === 'beam'
          ? beamExtendHit(m, el, pick, p.boundaryIds)
          : null;
    if (!hit) return null;
    const out = { end: hit.end, targetId: hit.targetId, point: pt(hit.point), distance: r1(hit.distance) };
    // 2D kresba: nový kus (náhled nástroje Prodloužit zvýrazní jen jeho).
    const added = draft ? draftExtendPiece(draft.shape, hit.end, hit.point) : null;
    return added ? { ...out, added } : out;
  },
});

export const elementTrimTarget = defineQuery<{ elementId: Id; point: Vec2; boundaryIds?: Id[] }, unknown>({
  name: 'element.trimTarget',
  label: 'Co se ořízne',
  description:
    'Co by element.trim udělal se stěnou při kliknutí v point: mode start / end (zkrátí se konec), middle ' +
    '(vyřízne se střed, stěna se rozdělí), none (nic ji neprotíná), inside (bod leží v průsečíku). U 2D kresby ' +
    'pieces (co zůstane) a removed (odstraněný kus); delete = smaže se celá (nic ji uvnitř neprotíná). cuts = nové ' +
    'konce: point (mm), targetId (hranice, na které konec skončí), corner: true = hranice v tom místě končila ' +
    'v T, obě stěny se napojí do rohu L (point = roh).',
  group: 'Úpravy',
  params: S.object({ elementId: S.id, point: S.point, boundaryIds: IDS }, ['elementId', 'point']),
  run(m, p) {
    const draft = m.drafts[p.elementId];
    if (draft) {
      const t = draftTrimPlan(m, draft, p.point, p.boundaryIds);
      if (t.mode === 'none') return { mode: t.mode, cuts: [], pieces: [], removed: [] };
      return { mode: t.mode, cuts: [], pieces: t.pieces, removed: t.removed };
    }
    const el = element(m, p.elementId);
    if (el.category !== 'wall') return { mode: 'none', cuts: [] };
    const plan = wallTrimPlan(m, el, p.point, p.boundaryIds);
    const cut = (c: { point: Vec2; targetId: Id; corner?: PathEnd }) => ({
      point: pt(c.point),
      targetId: c.targetId,
      ...(c.corner && { corner: true }),
    });
    if (plan.mode === 'middle') return { mode: plan.mode, cuts: [cut(plan.before), cut(plan.after)] };
    if (plan.mode === 'start' || plan.mode === 'end') return { mode: plan.mode, cuts: [cut(plan.cut)] };
    return { mode: plan.mode, cuts: [] };
  },
});
