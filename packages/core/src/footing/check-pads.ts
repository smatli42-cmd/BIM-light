// Kontroly patek (návrh základů 3.12): sloupek v zemi bez základu, mělká spára a patka mimo osu sloupku. Jen
// upozorňují; rozměry a únosnost posoudí statik.
import type { Beam } from '../beam/types.ts';
import type { CheckIssue } from '../check/walls.ts';
import { insidePolygons } from '../covering/clip-line.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { loosePosts, postOver } from './attach.ts';
import { groundLevel } from './depth.ts';
import type { FootingSolved } from './foundation.ts';
import { slabOver } from './levels.ts';
import { padExtent, padRect, postFoot } from './pads.ts';
import { footingMark } from './resolve.ts';
import type { FoundationRules } from './types.ts';

/** Jak vysoko nad podlahou smí pata sloupku být, aby ještě stál na zemi (patní plech, sokl; mm). */
const NEAR_GROUND = 100;

const plain = (outer: readonly Vec2[]) => [{ outer, holes: [] }];

/** Leží bod nad některým ze základů? */
const onFooting = (list: readonly FootingSolved[], at: Vec2): boolean =>
  list.some((s) => s.bodies.some((b) => insidePolygons(at, b.shape)));

/** Sloupky u země bez základu, bez podlahové desky a mimo jiný základ. */
export function unsupportedPosts(m: Model, storeyId: Id, list: readonly FootingSolved[]): Beam[] {
  const floor = m.storeys[storeyId]?.elevation ?? 0;
  return loosePosts(m, storeyId).filter((b) => {
    const foot = postFoot(m, b);
    return foot.z <= floor + NEAR_GROUND && !slabOver(m, { storeyId }, foot.at) && !onFooting(list, foot.at);
  });
}

/** Název sloupku pro člověka: název typu („Pergola 140 × 140“). */
export const postTitle = (m: Model, b: Beam): string => m.beamTypes[b.typeId]?.name ?? 'Sloupek';

export function missingPads(m: Model, storeyId: Id, list: readonly FootingSolved[]): CheckIssue[] {
  return unsupportedPosts(m, storeyId, list).map((b) => ({
    kind: 'footingMissing',
    wallIds: [b.id],
    at: postFoot(m, b).at,
    message: `Sloupek „${postTitle(m, b)}“ nemá základ.`,
    fix: { label: 'Založit patku', command: 'footing.create', params: { postId: b.id } },
  }));
}

/** Patka pod deskou domu má mez jako vnitřní základ, venku jako obvod. */
export const padLimit = (m: Model, s: FootingSolved, r: FoundationRules): number =>
  s.pad && slabOver(m, s.footing, s.pad.at) ? r.depthInner : r.depthOuter;

export function shallowPad(m: Model, s: FootingSolved, r: FoundationRules): CheckIssue[] {
  if (!s.pad) return [];
  const depth = Math.round(groundLevel(m, s.footing.storeyId) - s.range.bottom);
  const limit = padLimit(m, s, r);
  if (depth >= limit) return [];
  const where = depth >= 0 ? `${depth} mm pod terénem` : `${-depth} mm nad terénem`;
  return [
    {
      kind: 'footingShallow',
      wallIds: [s.footing.id],
      at: s.pad.at,
      message: `Patka ${footingMark(m, s.footing)}: spára je ${where}, zadáno je nejméně ${limit}.`,
    },
  ];
}

/** Průřez sloupku musí celý sedět na patce. */
export function offPost(m: Model, s: FootingSolved): CheckIssue[] {
  const post = s.pad && (s.post ?? postOver(m, s));
  if (!s.pad || !post) return [];
  const foot = postFoot(m, post);
  const top = s.parts[0]?.part;
  const size = (top && s.pad.sizes[top.id]) ?? { topWidth: 0, topLength: 0, ...padExtent(s.pad) };
  const ring = padRect(s.pad.at, s.pad.angle, size.topWidth + 1, size.topLength + 1);
  if (foot.outline.every((p) => insidePolygons(p, plain(ring)))) return [];
  const beside = Math.round(dist(foot.at, s.pad.at));
  const why = beside ? `střed je ${beside} mm vedle` : 'sloupek je širší než patka';
  return [
    {
      kind: 'footingOffset',
      wallIds: [s.footing.id, post.id],
      at: s.pad.at,
      message: `Patka ${footingMark(m, s.footing)} nenese celý sloupek: ${why}.`,
      ...(beside && {
        fix: {
          label: 'Vrátit pod sloupek',
          command: 'footing.alignToWall',
          params: { footingIds: [s.footing.id] },
        },
      }),
    },
  ];
}
