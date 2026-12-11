// Příkaz cabinet.create (návrh nábytku N1): skříň z pomůcky „korpus“ – volně v bodě s natočením, nebo zády
// ke stěně (wallId: natočení podle stěny, bod = střed šířky). Materiály rolí se načtou z knihovny (LTD).
import { corpusBoards } from '../../cabinet/corpus.ts';
import { spacesFromCorpus } from '../../cabinet/spaces.ts';
import { againstWall } from '../../cabinet/place.ts';
import type { BoardRole, Cabinet, RoleSpec } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { storeyOf, wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkCorpus,
  corpusFrom,
  CORPUS_FIELDS,
  defaultRoles,
  GROUP,
  putCabinet,
  type CorpusInput,
} from './shared.ts';

interface CreateParams extends CorpusInput {
  storeyId?: Id;
  point: Vec2;
  angle?: number;
  wallId?: Id;
  elevation?: number;
  mark?: string;
  name?: string;
  thickness?: number;
  back?: boolean;
  status?: Status;
}

export const cabinetCreate = defineCommand<CreateParams>({
  name: 'cabinet.create',
  label: 'Skříň',
  description:
    'Vloží skříň na míru z pomůcky korpus: šířka × výška × hloubka (hloubka včetně dvířek), sokl, počet ' +
    'polic a dvířek (0 / 1 / 2 – dvoukřídlá se otevírají od krajů ke středu). Bez wallId je point levý ' +
    'přední dolní roh a angle natočení šířky (°); s wallId se skříň postaví zády na líc stěny na straně ' +
    'bodu point (bod = střed šířky, natočení podle stěny). Dílce (boky, dno, strop, záda, sokl, police, ' +
    'dvířka) jsou pak volně upravitelné (cabinet.setBoard); vrací id skříně, dílce ukáže cabinet.list.',
  group: GROUP,
  examples: [
    {
      storeyId: 'STOREY_ID',
      point: { x: 0, y: 0 },
      width: 820,
      height: 1500,
      depth: 280,
      plinth: 80,
      doors: 2,
    },
    {
      wallId: 'WALL_ID',
      point: { x: 2000, y: 100 },
      width: 600,
      height: 2100,
      depth: 600,
      shelves: 4,
      doors: 1,
    },
  ],
  params: S.object(
    {
      storeyId: { ...S.id, description: 'podlaží (bez wallId povinné; se stěnou podlaží stěny)' },
      point: S.point,
      angle: S.number('natočení šířky skříně (°, proti směru hodin), výchozí 0; s wallId se nepoužije'),
      wallId: { ...S.id, description: 'stěna, ke které skříň přiléhá zády' },
      elevation: S.number('spodek skříně nad podlahou (mm), výchozí 0'),
      mark: { type: 'string', description: 'označení atypu (A12)' },
      name: { type: 'string', description: 'název skříně' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
      ...CORPUS_FIELDS,
      thickness: S.number('tloušťka desek korpusu a polic (mm), výchozí podle knihovny (18)', {
        minimum: 6,
        maximum: 60,
      }),
      back: { type: 'boolean', description: 'záda skříně; false = bez zad (smazaná trvale), výchozí true' },
    },
    ['point', 'width', 'height', 'depth'],
  ),
  run(model, p, ctx) {
    const corpus = corpusFrom(p);
    const r = withThickness(defaultRoles(model, ctx.newId), p.thickness);
    checkCorpus(corpus, r.roles);
    const wall = p.wallId ? wallOf(model, p.wallId) : undefined;
    const storeyId = wall ? wall.storeyId : p.storeyId;
    if (!storeyId) fail('invalid-params', 'storeyId: skříň mimo stěnu potřebuje podlaží');
    storeyOf(model, storeyId);
    const place = wall
      ? againstWall(model, wall, p.point, corpus.width, corpus.depth)
      : { position: { x: p.point.x, y: p.point.y }, angle: p.angle ?? 0 };
    const c: Cabinet = {
      id: ctx.newId(),
      ifcClass: 'IfcFurniture',
      category: 'furniture',
      discipline: 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId,
      ...place,
      elevation: p.elevation ?? 0,
      mark: p.mark ?? '',
      name: p.name ?? 'Skříň',
      roles: r.roles,
      boards: corpusBoards(corpus, r.roles).filter((b) => p.back !== false || b.gen !== 'back'),
      ...(p.back === false && { removed: ['back'] }),
      corpus,
      spaces: spacesFromCorpus(corpus),
    };
    return { model: putCabinet(r.model, c), created: [c.id] };
  },
});

/** Nová skříň od nuly (připomínka uživatele 2026-12-11 – 1): tloušťka desek korpusu a polic. */
function withThickness<T extends { roles: Record<BoardRole, RoleSpec> }>(r: T, t: number | undefined): T {
  if (t === undefined) return r;
  const roles = { ...r.roles };
  for (const k of ['carcass', 'shelfFixed', 'shelfAdjustable'] as const)
    roles[k] = { ...roles[k], thickness: t };
  return { ...r, roles };
}
