// Kontroly základů (návrh 3.12): nosná stěna bez základu, mělká základová spára, pas mimo stěnu; patky jsou
// v check-pads.ts. Jen upozorňují;
// rozměry a únosnost posoudí statik. Podlaží se hlídá, až na něm první základ stojí – rozdělaný dům nevaruje.
import type { CheckIssue } from '../check/walls.ts';
import { nearestOnPath, pointAt, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { candidateUnderAxis } from './attach.ts';
import { badOpenings, highSteps, lostSteps } from './check-along.ts';
import { flatFooting, isFlat } from './check-flat.ts';
import { missingPads, offPost, shallowPad, unsupportedPosts } from './check-pads.ts';
import {
  coreCovered,
  footingCandidates,
  wallPlace,
  type FootingCandidate,
  type WallPlace,
} from './candidates.ts';
import { groundLevel } from './depth.ts';
import { foundation, isBuried, soleOf, type FootingSolved } from './foundation.ts';
import { footingBase, footingMark, partSpan, mainWidth, ownWidth } from './resolve.ts';
import {
  DEFAULT_FOOTING_BOTTOM,
  DEFAULT_FOUNDATION_RULES,
  type FootingTop,
  type FoundationRules,
} from './types.ts';

export const FOOTING_CHECKS = [
  'footingMissing',
  'footingShallow',
  'footingOffset',
  'footingBuried',
  'footingFlat',
  'footingOpening',
  'footingStep',
] as const;
export type FootingCheckKind = (typeof FOOTING_CHECKS)[number];

export const foundationRules = (m: Model): FoundationRules => ({
  ...DEFAULT_FOUNDATION_RULES,
  ...m.project.foundationRules,
});

/** Nejčastější hodnota podle klíče (první při shodě). */
function commonest<T>(list: readonly T[], key: (x: T) => string): T | undefined {
  const count = new Map<string, number>();
  for (const x of list) count.set(key(x), (count.get(key(x)) ?? 0) + 1);
  return [...list].sort((a, b) => (count.get(key(b)) ?? 0) - (count.get(key(a)) ?? 0))[0];
}

/** Jak se založí stěna, která základ nemá: typ, horní líc a spára jako většina pasů podlaží. */
export interface FootingLike {
  readonly mark: string;
  readonly typeId: Id;
  readonly top: FootingTop;
  readonly bottom: number;
}

export function footingLike(list: readonly FootingSolved[]): FootingLike | null {
  const strips = list.filter((x) => !x.pad);
  const s = commonest(strips, (x) => JSON.stringify([x.type.id, x.values.top, x.values.bottom]));
  if (!s) return null;
  const { top, bottom } = s.values;
  return { mark: s.type.mark, typeId: s.type.id, top, bottom: bottom ?? DEFAULT_FOOTING_BOTTOM };
}

/** Jak založit stěnu na podlaží – podle pasů hlavního modelu, které se nebourají. */
export const footingLikeOn = (m: Model, storeyId: Id): FootingLike | null => footingLike(main(m, storeyId));

/** Samostatné pasy, které leží pod nosnou stěnou bez vlastního základu: stěna → pas. */
function looseUnder(m: Model, list: readonly FootingSolved[]): Map<Id, FootingSolved> {
  const loose = list.filter((s) => s.footing.place.on === 'line');
  return new Map(
    loose.flatMap((s) => {
      const w = candidateUnderAxis(m, s);
      return w ? [[w.id, s] as const] : [];
    }),
  );
}

const main = (m: Model, storeyId?: Id) =>
  foundation(m).filter(
    (s) =>
      s.footing.variant.kind === 'main' &&
      s.footing.status !== 'demolished' &&
      (!storeyId || s.footing.storeyId === storeyId),
  );

/** Nosné stěny bez základu na podlažích, kde už základy jsou (nestojí-li na jiné nosné stěně nebo na cizím pasu). */
export function unsupportedWalls(m: Model, storeyId?: Id): (FootingCandidate & { readonly storeyId: Id })[] {
  const list = main(m, storeyId);
  const loose = looseUnder(m, list);
  const shapes = list.flatMap((s) => s.bodies.flatMap((b) => b.shape));
  return [...new Set(list.map((s) => s.footing.storeyId))].flatMap((id) =>
    (footingCandidates(m, id)?.bearing ?? [])
      .filter((c) => !loose.has(c.wallId) && !coreCovered(m, m.elements[c.wallId] as Wall, shapes))
      .map((c) => ({ ...c, storeyId: id })),
  );
}

/** Sloupky bez základu na podlažích, kde už základy jsou. */
export function postsWithoutFooting(m: Model, storeyId?: Id): { readonly id: Id; readonly storeyId: Id }[] {
  const list = main(m, storeyId);
  return [...new Set(list.map((s) => s.footing.storeyId))].flatMap((id) => unsupportedPosts(m, id, list));
}

function missing(m: Model, storeyId?: Id): CheckIssue[] {
  return unsupportedWalls(m, storeyId).flatMap((c): CheckIssue[] => {
    const wall = m.elements[c.wallId] as Wall;
    const like = footingLikeOn(m, c.storeyId);
    return [
      {
        kind: 'footingMissing',
        wallIds: [c.wallId],
        at: pointAt(wall.path, 0.5),
        message: `Nosná stěna „${c.place} ${c.thickness}“ nemá základ.`,
        ...(like && {
          fix: {
            label: `Založit pas ${like.mark}`,
            command: 'footing.create',
            params: { wallId: c.wallId, typeId: like.typeId, top: { ...like.top }, bottom: like.bottom },
          },
        }),
      },
    ];
  });
}

const PLACE_ADJ: Readonly<Record<WallPlace, string>> = {
  severní: 'Severní',
  jižní: 'Jižní',
  východní: 'Východní',
  západní: 'Západní',
  střední: 'Střední',
};
const placeOf = (m: Model, wall: Wall | null) => (wall ? wallPlace(m, wall) : null);
/** „Východní pas Z1“, samostatný „Pas Z1“. */
const nameOf = (m: Model, s: FootingSolved, wall: Wall | null) => {
  const place = placeOf(m, wall);
  return `${place ? `${PLACE_ADJ[place]} pas` : 'Pas'} ${footingMark(m, s.footing)}`.trim();
};

function shallow(m: Model, s: FootingSolved, wall: Wall | null, r: FoundationRules): CheckIssue[] {
  const depth = Math.round(groundLevel(m, s.footing.storeyId) - soleOf(s).high);
  const limit = placeOf(m, wall) === 'střední' ? r.depthInner : r.depthOuter;
  if (depth >= limit) return [];
  const where = depth >= 0 ? `${depth} mm pod terénem` : `${-depth} mm nad terénem`;
  return [
    {
      kind: 'footingShallow',
      wallIds: [s.footing.id],
      at: pointAt(s.axis, 0.5),
      message: `${nameOf(m, s, wall)}: spára je ${where}, zadáno je nejméně ${limit}.`,
    },
  ];
}

/** Okraje pasu vůči středu nosné vrstvy stěny (mm, doleva od čáry stěny kladně) a šířka té vrstvy. */
function edges(m: Model, s: FootingSolved, wall: Wall): { lo: number; hi: number; core: number } | null {
  const base = footingBase(m, { ...s.footing, place: { on: 'host' } }, wall);
  if (!base) return null;
  const w = mainWidth(s.type, s.hostWidth);
  const own = ownWidth(s.type, s.values, s.hostWidth, w);
  if (s.footing.place.on === 'host') return { ...partSpan(w, own, base, s.values), core: base.width };
  // Samostatný pas: vzdálenost středu jeho osy od středu nosné vrstvy.
  const mid = pointAt(s.axis, 0.5);
  const near = nearestOnPath(base.path, mid);
  const d = near.distance;
  return { lo: d - own / 2, hi: d + own / 2, core: base.width };
}

function offWall(m: Model, s: FootingSolved, wall: Wall | null, r: FoundationRules): CheckIssue[] {
  const e = wall && edges(m, s, wall);
  if (!e) return [];
  const over = Math.round(Math.min(e.hi - e.core / 2, -e.core / 2 - e.lo));
  if (over >= r.overhang) return [];
  const beside = Math.round(Math.abs(e.lo + e.hi) / 2);
  const why =
    over < 0
      ? `neleží pod stěnou: ${beside ? `osa je ${beside} mm vedle` : `je o ${-over} mm užší na každé straně`}.`
      : `přesahuje nosnou vrstvu stěny jen o ${over} mm, zadáno je nejméně ${r.overhang}.`;
  const moved = s.footing.place.on === 'line' || !!s.footing.manual?.axis || !!s.footing.manual?.offset;
  const at: Vec2 = pointAt(s.axis, 0.5);
  return [
    {
      kind: 'footingOffset',
      wallIds: [s.footing.id, wall.id],
      at,
      message: `${nameOf(m, s, wall)} ${why}`,
      ...(moved && {
        fix: {
          label: 'Vrátit pod stěnu',
          command: 'footing.alignToWall',
          params: { footingIds: [s.footing.id] },
        },
      }),
    },
  ];
}

/** Základ bez tvaru (celý v jiném) je v modelu navíc; pas jde smazat, stěnu nese ten druhý. */
function buried(m: Model, s: FootingSolved, wall: Wall | null): CheckIssue {
  const name = titleOf(m, s, wall);
  const fix = {
    label: 'Smazat pas',
    command: 'footing.delete',
    params: { footingIds: [s.footing.id] },
  };
  return {
    kind: 'footingBuried',
    wallIds: [s.footing.id],
    at: s.pad?.at ?? pointAt(s.axis, 0.5),
    message: `${name} nemá vlastní tvar: celý leží v jiném základu.`,
    ...(!s.pad && { fix }),
  };
}

const titleOf = (m: Model, s: FootingSolved, wall: Wall | null) =>
  s.pad ? `Patka ${footingMark(m, s.footing)}` : nameOf(m, s, wall);

/** Všechna varování základů (podlaží volitelně). */
export function checkFoundation(m: Model, storeyId?: Id): CheckIssue[] {
  const list = main(m, storeyId);
  if (!list.length) return [];
  const r = foundationRules(m);
  const shaped = list.filter((s) => !isBuried(s) && !isFlat(s));
  const under = new Map([...looseUnder(m, list)].map(([w, s]) => [s.footing.id, m.elements[w] as Wall]));
  const wallOf = (s: FootingSolved) => s.wall ?? under.get(s.footing.id) ?? null;
  return [
    ...missing(m, storeyId),
    ...[...new Set(list.map((s) => s.footing.storeyId))].flatMap((id) => missingPads(m, id, list)),
    ...list.filter(isBuried).map((s) => buried(m, s, wallOf(s))),
    ...list.filter(isFlat).map((s) => flatFooting(s, titleOf(m, s, wallOf(s)))),
    ...shaped.flatMap((s) => (s.pad ? shallowPad(m, s, r) : shallow(m, s, wallOf(s), r))),
    ...shaped.flatMap((s) => (s.pad ? offPost(m, s) : offWall(m, s, wallOf(s), r))),
    ...shaped
      .filter((s) => s.extent)
      .flatMap((s) => {
        const name = nameOf(m, s, wallOf(s));
        return [...highSteps(s, name), ...lostSteps(s, name), ...badOpenings(s, name, r)];
      }),
  ];
}
