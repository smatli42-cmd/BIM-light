// Materiál čel, korpusů, zad nebo soklu všech kusů sestavy jedním krokem (maketa-menu-nabytku, Nastavit › Materiály
// „společné pro všechny kusy“). Kus, který takový dílec nemá, zůstane.
import { BOARD_ROLES, type BoardRole } from '../../cabinet/types.ts';
import { assemblyMembers } from '../../furniture-assembly/members.ts';
import type { Id } from '../../ids/index.ts';
import { cabinetSetRole } from '../cabinet/edit.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assemblyOf, GROUP } from './shared.ts';

interface Params {
  assemblyId: Id;
  roles: BoardRole[];
  materialId: Id | null;
}

export const assemblySetMaterial = defineCommand<Params>({
  name: 'assembly.setMaterial',
  label: 'Materiál celé sestavy',
  description:
    'Nastaví materiál materialId (null = bez materiálu) dílcům s rolemi roles ve všech kusech sestavy assemblyId ' +
    'najednou: door + drawerFront = čela, carcass + police = korpusy, back = záda, plinth = sokl. Pracovní desku mění ' +
    'worktop.update, společný díl assembly.updateSharedPart, jeden kus cabinet.setRole.',
  group: GROUP,
  examples: [{ assemblyId: 'ASSEMBLY_1', roles: ['door', 'drawerFront'], materialId: 'MATERIAL_1' }],
  params: S.object(
    {
      assemblyId: S.id,
      roles: { type: 'array', items: S.enumOf(BOARD_ROLES, 'role dílce') },
      materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál; null = bez materiálu' },
    },
    ['assemblyId', 'roles', 'materialId'],
  ),
  run(model, p, ctx) {
    const a = assemblyOf(model, p.assemblyId);
    const hits = assemblyMembers(model, a).flatMap((c) =>
      p.roles.filter((r) => c.boards.some((b) => b.role === r)).map((role) => ({ cabinetId: c.id, role })),
    );
    if (!hits.length) fail('invalid', `roles: žádný kus sestavy ${a.mark} takový dílec nemá`);
    const materialId = p.materialId;
    return {
      model: hits.reduce((m, h) => cabinetSetRole.run(m, { ...h, materialId }, ctx).model, model),
    };
  },
});
