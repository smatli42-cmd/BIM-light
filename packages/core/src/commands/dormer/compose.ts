// Příkaz Složit zpět na vikýř (docs/navrh-podkrovi-detaily.md 4): opak příkazu Odpojit vikýř.
import { composeDormer } from '../../dormer/compose.ts';
import { PART_NAMES } from '../../dormer/part-names.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const dormerCompose = defineCommand<{ elementId: Id }>({
  name: 'dormer.compose',
  label: 'Složit zpět na vikýř',
  description:
    'Z odpojených dílů udělá zase vikýř: k libovolnému dílu elementId (čelo, bočnice, střecha vikýře, otvor v hlavní ' +
    'střeše, podhled) najde podle tvaru ostatní, přečte z nich míry a naváže je. Díl jiný než spočítaný (jiný typ ' +
    'stěny, posunutý) zůstane ručně upravený se zámkem. Funguje i na vikýř odpojený dřív nebo nakreslený ručně, jen ' +
    'pultový. Chybí-li díl, nic nezmění a napíše který. Vrací [id vikýře].',
  group: 'Střecha',
  params: S.object({ elementId: S.id }, ['elementId']),
  run(model, p, ctx) {
    const r = composeDormer(model, p.elementId, ctx.newId);
    if (typeof r === 'string') return fail('invalid', r);
    const names = [...r.locked.map((k) => PART_NAMES[k]), ...(r.ceilingLocked ? ['podhled vikýře'] : [])];
    const notes = [
      ...(names.length ? [`Ručně upravené díly zůstaly, jak jsou: ${names.join(', ')}`] : []),
      ...(r.kneeWhole ? ['Zeď pod čelem zůstala bez výřezu, doplní ho Vrátit generátoru'] : []),
    ];
    return { model: r.model, created: [r.dormer.id], notes };
  },
});
