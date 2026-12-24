// Dekor skříně z palety (připomínka uživatele 2026-12-11 / 7, E3): jeden příkaz = jeden krok Zpět. Materiál
// se načte z knihovny, když v projektu chybí. Celá skříň / čela / role nastaví materiál a dekor rolí
// a zruší vlastní materiál jejich dílců (Rozhodl Code); dílce dostanou vlastní materiál.
import {
  CABINET_PALETTE,
  edgeForDecor,
  FRONT_ROLES,
  PAINT_TARGETS,
  type PaintTarget,
} from '../../cabinet/palette.ts';
import { ROLE_DEFAULTS } from '../../cabinet/roles.ts';
import { BOARD_ROLES, type BoardRole, type Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, ensureMaterial, GROUP, putCabinet } from './shared.ts';

interface PaintParams {
  cabinetId: Id;
  decor: string;
  target: PaintTarget;
  role?: BoardRole;
  boardIds?: string[];
}

/** Zrcadlo a sklo dekor celé skříně nemění; přebarví je jen target role nebo boards (RN-90). */
const GLASS_ROLES: ReadonlySet<BoardRole> = new Set(['mirror', 'glass']);

function paintRoles(c: Cabinet, roles: readonly BoardRole[], materialId: Id | null, decor: string): Cabinet {
  const next = { ...c.roles };
  for (const r of roles) {
    const old = c.roles[r] ?? { ...ROLE_DEFAULTS[r], materialId: null };
    next[r] = { ...old, materialId, decor, edge: edgeForDecor(old.edge, old.decor, decor) };
  }
  const boards = c.boards.map((b) => {
    if (!roles.includes(b.role) || b.materialId === undefined) return b;
    const { materialId: _m, ...rest } = b;
    return rest;
  });
  return { ...c, roles: next, boards };
}

export const cabinetPaint = defineCommand<PaintParams>({
  name: 'cabinet.paint',
  label: 'Dekor skříně',
  description:
    'Dekor z palety skříní (decor = klíč: ' +
    CABINET_PALETTE.map((p) => `${p.key} ${p.decor}`).join(', ') +
    ') na target: cabinet = celá skříň (kromě zrcadla a skla), fronts = čela (dvířka a čela zásuvek), role = jedna role (role), ' +
    'boards = vybrané dílce (boardIds, vlastní materiál dílce). Materiál se načte z knihovny.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      decor: S.enumOf(
        CABINET_PALETTE.map((p) => p.key),
        'klíč dekoru z palety',
      ),
      target: S.enumOf(PAINT_TARGETS, 'cabinet / fronts / role / boards'),
      role: S.enumOf(BOARD_ROLES, 'role dílců (target role)'),
      boardIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
    },
    ['cabinetId', 'decor', 'target'],
  ),
  run(model, { cabinetId, decor, target, role, boardIds }, ctx) {
    const c = cabinetOf(model, cabinetId);
    const entry =
      CABINET_PALETTE.find((p) => p.key === decor) ?? fail('invalid-params', `Dekor ${decor} není`);
    const got = ensureMaterial(model, entry.key, ctx.newId);
    if (target === 'boards') {
      const ids = boardIds ?? fail('invalid-params', 'boardIds: chybí vybrané dílce');
      for (const id of ids)
        if (!c.boards.some((b) => b.id === id)) fail('not-found', `Dílec ${id} ve skříni není`);
      const boards = c.boards.map((b) => (ids.includes(b.id) ? { ...b, materialId: got.id } : b));
      return { model: putCabinet(got.model, { ...c, boards }) };
    }
    const roles =
      target === 'cabinet'
        ? BOARD_ROLES.filter((r) => !GLASS_ROLES.has(r))
        : target === 'fronts'
          ? FRONT_ROLES
          : [role ?? fail('invalid-params', 'role: chybí role')];
    return { model: putCabinet(got.model, paintRoles(c, roles, got.id, entry.decor)) };
  },
});
