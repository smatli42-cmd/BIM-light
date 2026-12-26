// Na čem stojí celá sestava (menu nábytku E7): kolečka, nožky, nohy nebo podnož z AI pod všechny skříně na podlaze
// najednou. Společný sokl sestavy zmizí ve stejném kroku Zpět; kusy mění cabinet.setUnderside (stejná pravidla).
import { standingMembers } from '../../furniture-assembly/standing.ts';
import type { Id } from '../../ids/index.ts';
import { partTypeFor } from '../cabinet/part-type.ts';
import { cabinetSetUnderside, UNDERSIDE_SCHEMA, type UndersideFields } from '../cabinet/underside.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assemblyOf, GROUP } from './shared.ts';
import { assemblyRemoveSharedPart } from './shared-part.ts';

export const assemblySetUnderside = defineCommand<UndersideFields & { id: Id }>({
  name: 'assembly.setUnderside',
  label: 'Nohy a podnož sestavy',
  description:
    'Postaví všechny skříně sestavy id na podlaze na kolečka, nožky, nohy z AI nebo podnož z AI (parametry jako ' +
    'cabinet.setUnderside); společný sokl sestavy přitom zmizí a výška kusů zůstane. none nohy odebere. Stoly, horní ' +
    'skříňky a spotřebič bez soklu vynechá.',
  group: GROUP,
  examples: [{ id: 'ASSEMBLY_1', kind: 'foot', height: 150, part: { template: 'turned-leg' } }],
  params: S.object({ id: S.id, ...UNDERSIDE_SCHEMA }, ['id', 'kind']),
  run(model, { id, part, ...p }, ctx) {
    const a = assemblyOf(model, id);
    const list = standingMembers(model, a);
    if (!list.length) fail('invalid', `Sestava ${a.mark} nemá skříň na podlaze`);
    const plinths = Object.values(model.cabinets)
      .filter((c) => c.shared?.assemblyId === id && c.shared.kind === 'plinth')
      .map((c) => c.id);
    let m =
      p.kind !== 'none' && plinths.length
        ? assemblyRemoveSharedPart.run(model, { ids: plinths }, ctx).model
        : model;
    // Šablona a typ se založí jednou pro celou sestavu.
    const got = part && partTypeFor(m, ctx, p.kind === 'base' ? 'tableBase' : 'leg', part, 'part');
    if (got) m = got.model;
    const shape = part === undefined ? {} : { part: got ? { typeId: got.typeId } : null };
    for (const c of list) m = cabinetSetUnderside.run(m, { cabinetId: c.id, ...p, ...shape }, ctx).model;
    return { model: m };
  },
});
