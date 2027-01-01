// Nový základ podle místa: pas pod stěnou nebo po vlastní čáře, patka pod sloupkem nebo v bodě (návrh základů 3.1).
import { groundLevel } from '../../footing/depth.ts';
import { DEFAULT_LINE_WIDTH, DEFAULT_PAD_KEY } from '../../footing/library.ts';
import { slabOver } from '../../footing/levels.ts';
import { isPost, postFoot } from '../../footing/pads.ts';
import { footingUnder } from '../../footing/resolve.ts';
import {
  DEFAULT_FOOTING_BOTTOM,
  type Footing,
  type FootingPlace,
  type FootingShape,
  type FootingTop,
  type FootingType,
  type FoundationRelation,
} from '../../footing/types.ts';
import { pathLength, pointAt, type Path, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import type { ElementBase, Model, Status } from '../../model/types.ts';
import { arcProblem } from '../../wall/shape.ts';
import { storeyOf, wallOf } from '../lookup.ts';
import { fail, type CommandContext } from '../types.ts';
import { ensureFootingType } from './shared.ts';

export interface PlaceParams {
  wallId?: Id;
  postId?: Id;
  storeyId?: Id;
  path?: Path;
  width?: number;
  at?: Vec2;
  angle?: number;
  typeId?: string;
  top?: Partial<FootingTop>;
  bottom?: number;
  status?: Status;
}

type Host = Pick<ElementBase, 'id' | 'discipline' | 'status' | 'variant' | 'storeyId'>;

interface Spot {
  readonly shape: FootingShape;
  readonly storeyId: Id;
  readonly place: FootingPlace;
  readonly host: Host | null;
  /** Bod, nad kterým se hledá deska. */
  readonly at: Vec2;
}

function wallSpot(m: Model, wallId: Id): Spot {
  const wall = wallOf(m, wallId);
  if (footingUnder(m, wall.id)) fail('invalid', 'Pod stěnou už základ je');
  const at = pointAt(wall.path, 0.5);
  return { shape: 'strip', storeyId: wall.storeyId, place: { on: 'host' }, host: wall, at };
}

function postSpot(m: Model, postId: Id): Spot {
  const post = m.elements[postId];
  if (post?.category !== 'beam') return fail('not-found', `Sloupek ${postId} neexistuje`);
  if (!isPost(post)) fail('invalid', 'Patka jde jen pod sloupek (trám s rolí Sloupek)');
  if (footingUnder(m, post.id)) fail('invalid', 'Pod sloupkem už základ je');
  const { at } = postFoot(m, post);
  return { shape: 'pad', storeyId: post.storeyId, place: { on: 'host' }, host: post, at };
}

/** Mez oblouku pasu po vlastní čáře (RP3112-2), jen pro nově zadanou čáru – pasy ze souborů zůstanou, jak jsou. */
export function checkArc(path: Path) {
  const problem = arcProblem(path, 'pasu');
  if (problem) fail('invalid', problem);
}

/** Místo základu z parametrů; právě jedno z wallId, postId, path, at. */
export function spotOf(m: Model, p: PlaceParams): Spot {
  const given = [p.wallId, p.postId, p.path, p.at].filter((x) => x !== undefined).length;
  if (given !== 1) fail('invalid-params', 'Zadej právě jedno: wallId, postId, path nebo at');
  if (p.wallId) return wallSpot(m, p.wallId);
  if (p.postId) return postSpot(m, p.postId);
  if (!p.storeyId) return fail('invalid-params', 'Samostatný základ potřebuje storeyId');
  const storeyId = storeyOf(m, p.storeyId).id;
  if (p.at) {
    const place = { on: 'point' as const, at: p.at, angle: p.angle ?? 0 };
    return { shape: 'pad', storeyId, place, host: null, at: p.at };
  }
  const path = p.path as Path;
  if (pathLength(path) < 100) fail('invalid', 'Čára pasu musí mít aspoň 100 mm');
  checkArc(path);
  const place = { on: 'line' as const, path, width: p.width ?? DEFAULT_LINE_WIDTH };
  return { shape: 'strip', storeyId, place, host: null, at: pointAt(path, 0.5) };
}

/**
 * Výchozí horní líc: pod deskou, je-li nad základem; jinak patka pod sloupkem v jeho patě, samostatný základ na
 * upraveném terénu. Pas pod stěnou podle typu.
 */
export function defaultTop(m: Model, s: Spot, type: FootingType): FootingTop {
  if (s.host && s.shape === 'strip') return { at: type.top ?? 'slab', offset: 0 };
  if (slabOver(m, s, s.at)) return { at: 'slab', offset: 0 };
  if (s.host) return { at: 'host', offset: 0 };
  const floor = m.storeys[s.storeyId]?.elevation ?? 0;
  return { at: 'level', offset: groundLevel(m, s.storeyId) - floor };
}

/** Základ na místě a jeho vztah k hostiteli (varianta podle něj, stav bez zadaného také). */
export function placedFooting(m: Model, p: PlaceParams, ctx: CommandContext) {
  const s = spotOf(m, p);
  const t = ensureFootingType(m, p.typeId ?? (s.shape === 'pad' ? DEFAULT_PAD_KEY : undefined), ctx.newId);
  if (t.type.shape !== s.shape)
    fail('invalid', s.shape === 'pad' ? 'Sem patří typ patky, ne pasu' : 'Sem patří typ pasu, ne patky');
  const top = defaultTop(t.model, s, t.type);
  const bottom = p.bottom ?? (s.shape === 'pad' ? undefined : DEFAULT_FOOTING_BOTTOM);
  const footing: Footing = {
    id: ctx.newId(),
    ifcClass: IFC_CLASS.footing,
    category: 'footing',
    discipline: s.host?.discipline ?? 'architecture',
    status: p.status ?? s.host?.status ?? 'new',
    variant: s.host?.variant ?? ctx.variant,
    storeyId: s.storeyId,
    typeId: t.type.id,
    place: s.place,
    top: p.top ? { at: p.top.at ?? top.at, offset: p.top.offset ?? 0 } : top,
    ...(bottom !== undefined && { bottom }),
  };
  const relation: FoundationRelation | null = s.host && {
    id: ctx.newId(),
    kind: 'foundation',
    footingId: footing.id,
    hostId: s.host.id,
  };
  return { model: t.model, footing, relation };
}
