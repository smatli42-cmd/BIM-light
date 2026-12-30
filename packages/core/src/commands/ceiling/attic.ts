// Příkaz podhledu v podkroví (P10): kudy podhled vede, výška vodorovné části, odsazení předstěny, mezera pod krovem a zlomy.
import { atticGap } from '../../ceiling/attic.ts';
import { checkHeight, heightRange } from '../../ceiling/check-height.ts';
import { collarBottom } from '../../ceiling/collars.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import {
  CEILING_JOINTS,
  MIN_CEILING_DROP,
  type Ceiling,
  type CeilingAttic,
  type CeilingJoint,
} from '../../ceiling/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { FRONT_DEPTH } from '../../wall-front/type.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext, type CommandResult } from '../types.ts';
import { withoutFronts } from './attic-fronts-off.ts';
import { atticFronts, frontsDepth, deepened, withFronts } from './attic-fronts.ts';
import { flatHeight, partly } from './attic-flat.ts';
import { ceilingOf, GROUP, putCeilings } from './shared.ts';

/** Kudy podhled vede: po krokvích do hřebene, s vodorovnou částí pod kleštinami, a totéž s předstěnou. */
export const ATTIC_PATHS = ['rafters', 'collar', 'front'] as const;
export type AtticPath = (typeof ATTIC_PATHS)[number];
/** Výchozí výška vodorovné části a odsazení předstěny (mm, maketa). */
export const ATTIC_DEFAULTS = { height: 2500, depth: 600 } as const;
const MAX_GAP = 600;

export interface AtticInput {
  path?: AtticPath | 'off';
  clearHeight?: number;
  depth?: number;
  gap?: number | null;
  flatJoint?: CeilingJoint;
  kneeJoint?: CeilingJoint;
}

/** Kudy podhled teď vede; null = po šikminách nevede. */
export function atticPath(m: Model, id: Id): AtticPath | null {
  const attic = m.ceilings[id]?.attic;
  if (!attic) return null;
  if (attic.ridge) return 'rafters';
  return atticFronts(m, id).length ? 'front' : 'collar';
}

/** Údaje podkroví po změně; výchozí hodnoty se neukládají. */
function nextAttic(was: CeilingAttic | undefined, p: AtticInput, path: AtticPath): CeilingAttic {
  const gap = p.gap === undefined ? was?.gap : (p.gap ?? undefined);
  const joint = (k: 'flatJoint' | 'kneeJoint') => {
    const v = p[k] ?? was?.[k];
    return v && v !== 'flex' ? { [k]: v } : {};
  };
  return {
    ...(gap !== undefined && { gap }),
    ...(path === 'rafters' && { ridge: true as const }),
    ...joint('flatJoint'),
    ...joint('kneeJoint'),
  };
}

/** Výška vodorovné části bez zadání: pod kleštinami krovu, jinak 2 500, vždy pod hřebenem. */
function defaultHeight(m: Model, c: Ceiling): number {
  const s = solvedCeiling(m, c.id);
  if (!s) return ATTIC_DEFAULTS.height;
  const low = collarBottom(m, c, s.plan, s.floor);
  const under = low === null ? ATTIC_DEFAULTS.height : low - s.floor - atticGap(c.attic ?? {}, s.type);
  const top = (s.apex ?? Infinity) - s.floor - MIN_CEILING_DROP;
  return Math.max(2000, Math.floor(Math.min(under, top) / 10) * 10);
}

/** Výšku podhledu do hřebene dalo založení, ne uživatel. */
const founded = (m: Model, c: Ceiling): boolean =>
  c.height.from === 'slab' || c.height.value === flatHeight(m, c, defaultHeight(m, c)).value;

function inRange(m: Model, c: Ceiling): boolean {
  const range = heightRange(m, c);
  return !range || (c.height.value >= range.min && c.height.value <= range.max);
}

/** Podhled založený rovnou do hřebene si pamatuje výšku, ve které bude po přepnutí na rovný. */
export function withFlatHeight(m: Model, id: Id): Model {
  const c = ceilingOf(m, id);
  return putCeilings(m, [{ ...c, height: flatHeight(m, c, defaultHeight(m, c)) }]);
}

/** Přepne podhled na podkroví nebo změní jeho míry; společné pro ceiling.setAttic a ceiling.create. */
export function setAttic(m: Model, id: Id, p: AtticInput, ctx: CommandContext): CommandResult {
  const c = ceilingOf(m, id);
  if (p.path === 'off') {
    const { attic: _gone, ...flat } = c;
    const off = withoutFronts(m, id);
    const inside = !c.attic?.ridge || inRange(m, flat);
    const next = inside ? flat : { ...flat, height: flatHeight(m, c, defaultHeight(m, c)) };
    const model = putCeilings(off.model, [next]);
    return { model, notes: [...off.notes, ...(c.attic ? partly(model, id) : [])] };
  }
  const path = p.path ?? (p.clearHeight === undefined ? atticPath(m, id) : null) ?? keptPath(m, id);
  if (path === 'rafters' && p.clearHeight !== undefined)
    fail(
      'invalid-params',
      'Pod krokvemi vede podhled do hřebene, clearHeight má jen vodorovná část (collar, front)',
    );
  if (path === 'front' && c.outline.kind !== 'room')
    fail('invalid', 'Předstěnu má jen podhled přes celou místnost, tento má vlastní obrys');
  if (p.depth !== undefined && path !== 'front')
    fail('invalid-params', 'Odsazení má jen podhled s předstěnou');
  const draft: Ceiling = { ...c, attic: nextAttic(c.attic, p, path) };
  let now = putCeilings(m, [draft]);
  if (solvedCeiling(now, id)?.apex === null) fail('invalid', 'Nad podhledem není šikmá střecha');
  // Výška pod stropem je u podhledu do hřebene jen pozůstatek založení, vodorovnou část by dala jinam.
  const unset = !c.attic || (c.attic.ridge && founded(m, c));
  const height = p.clearHeight ?? (path !== 'rafters' && unset ? defaultHeight(now, draft) : undefined);
  if (height !== undefined) {
    const next: Ceiling = { ...draft, height: { from: 'floor', value: height } };
    now = putCeilings(now, [next]);
    checkHeight(now, next);
  }
  const made = frontsFor(now, id, path, p, ctx);
  return { ...made, notes: [...made.notes, ...noSlope(made.model, id)] };
}

/** Předstěny staví jen výslovná volba; změna zlomu nebo výšky smazanou nevrátí a hloubky nesjednotí. */
function frontsFor(m: Model, id: Id, path: AtticPath, p: AtticInput, ctx: CommandContext) {
  if (path !== 'front') return { ...withoutFronts(m, id), created: [] };
  const sized = p.depth === undefined ? m : deepened(m, id, p.depth, ctx);
  if (p.path !== 'front') return { model: sized, created: [], notes: [] };
  return withFronts(sized, id, p.depth ?? frontsDepth(m, id) ?? ATTIC_DEFAULTS.depth, ctx);
}

/** Zadaná výška ruší vedení do hřebene. */
const keptPath = (m: Model, id: Id): AtticPath => (atticPath(m, id) === 'front' ? 'front' : 'collar');

function noSlope(m: Model, id: Id): string[] {
  const s = solvedCeiling(m, id);
  return s && !s.slopes.length ? ['Střecha je všude výš než vodorovná část, šikminy tu nejsou.'] : [];
}

const JOINT = 'flex = pružný roh, round = oblý, shadow = stínová spára';
export const ATTIC_FIELDS = {
  depth: S.number(`odsazení předstěny od nízké stěny (mm), výchozí ${ATTIC_DEFAULTS.depth}`, {
    minimum: FRONT_DEPTH.min,
    maximum: FRONT_DEPTH.max,
  }),
  gap: {
    oneOf: [S.number('mm', { minimum: 0, maximum: MAX_GAP }), { type: 'null' as const }],
    description:
      'kolmo od spodního líce střechy k viditelnému líci šikminy (mm); null = rošt a desky skladby',
  },
  flatJoint: S.enumOf(CEILING_JOINTS, `zlom šikminy a stropu: ${JOINT}`),
  kneeJoint: S.enumOf(CEILING_JOINTS, `zlom šikminy a kolínka: ${JOINT}`),
};
const PATHS =
  'rafters = po krokvích až do hřebene, collar = vodorovná část pod kleštinami, front = totéž a předstěny u nízkých stěn';

export const ATTIC_PATH_SCHEMA = S.enumOf(ATTIC_PATHS, `podhled v podkroví: ${PATHS}`);

export const ceilingSetAttic = defineCommand<AtticInput & { ceilingId: Id }>({
  name: 'ceiling.setAttic',
  label: 'Podhled v podkroví',
  description:
    `Vede podhled po šikminách střechy (podkroví). path: ${PATHS}, off = zase jen vodorovný. clearHeight = světlá výška ` +
    'vodorovné části (mm; výchozí pod kleštinami krovu, jinak 2500). Sklon a kolínko se berou ze střechy a stěn a po ' +
    'jejich změně se přepočítají. Předstěny jsou skutečné stěny (wallFront), jde na ně věšet předměty. Výměry a délky ' +
    'zlomů vrací ceiling.get › attic. Co není zadané, zůstane.',
  group: GROUP,
  icon: 'ceiling',
  examples: [
    { ceilingId: 'CEILING_ID', path: 'collar', clearHeight: 2500 },
    { ceilingId: 'CEILING_ID', path: 'front', depth: 600, kneeJoint: 'shadow' },
  ],
  params: S.object(
    {
      ceilingId: S.id,
      path: S.enumOf([...ATTIC_PATHS, 'off'], 'kudy podhled vede'),
      clearHeight: S.number('světlá výška vodorovné části (mm)'),
      ...ATTIC_FIELDS,
    },
    ['ceilingId'],
  ),
  run: (model, { ceilingId, ...p }, ctx) => setAttic(model, ceilingId, p, ctx),
});
