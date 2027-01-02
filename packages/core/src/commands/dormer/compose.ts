// Příkaz Složit zpět na vikýř (docs/navrh-podkrovi-detaily.md 4): opak příkazu Odpojit vikýř. Díly, které nesedí, složí
// až po potvrzení odchylek (docs/STAV-vikyr.md, Rozhodl Code 37).
import { composeDormer, type Composed } from '../../dormer/compose.ts';
import { planCompose } from '../../dormer/deviations.ts';
import { PART_NAMES } from '../../dormer/part-names.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { composePlan, KNEE_NOTE, planText } from './compose-plan.ts';

/** Bez potvrzení jako dřív; co tak nejde a s potvrzením ano, vrátí seznam odchylek. */
function compose(model: Model, p: { elementId: Id; confirm?: boolean }, ctx: CommandContext): Composed {
  if (p.confirm) {
    const r = planCompose(model, p.elementId, ctx.newId);
    return typeof r === 'string' ? fail('invalid', r) : r.composed;
  }
  const r = composeDormer(model, p.elementId, ctx.newId);
  if (typeof r !== 'string') return r;
  const plan = p.confirm === undefined ? composePlan(model, p.elementId) : null;
  return fail('invalid', plan?.state === 'confirm' ? planText(plan) : r);
}

export const dormerCompose = defineCommand<{ elementId: Id; confirm?: boolean }>({
  name: 'dormer.compose',
  label: 'Složit zpět na vikýř',
  description:
    'Z odpojených dílů udělá zase vikýř: k libovolnému dílu elementId (čelo, bočnice, střecha vikýře, otvor v hlavní ' +
    'střeše, podhled) najde podle tvaru ostatní, přečte z nich míry a naváže je. Díl jiný než spočítaný (jiný typ ' +
    'stěny, posunutý) zůstane ručně upravený se zámkem. Funguje i na vikýř odpojený dřív nebo nakreslený ručně, jen ' +
    'pultový. Nesedí-li víc dílů, první volání nic nezmění a vrátí seznam odchylek (podrobně dotaz dormer.composePlan); ' +
    'ukaž ho uživateli a po jeho souhlasu zavolej znovu s confirm: true. Chybí-li díl, nic nezmění a napíše který. ' +
    'Vrací [id vikýře].',
  group: 'Střecha',
  params: S.object(
    {
      elementId: S.id,
      confirm: {
        type: 'boolean',
        description: 'true = uživatel odchylky potvrdil, složit; false = jen napsat, proč to nejde bez nich',
      },
    },
    ['elementId'],
  ),
  run(model, p, ctx) {
    const r = compose(model, p, ctx);
    const names = [...r.locked.map((k) => PART_NAMES[k]), ...(r.ceilingLocked ? ['podhled vikýře'] : [])];
    const notes = [
      ...(names.length ? [`Ručně upravené díly zůstaly, jak jsou: ${names.join(', ')}`] : []),
      ...(r.kneeWhole ? [KNEE_NOTE] : []),
    ];
    return { model: r.model, created: [r.dormer.id], notes };
  },
});
