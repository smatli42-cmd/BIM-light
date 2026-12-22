// Druh soklu celé sestavy (navrh-nozky 3.5, 3.6): „dej celou linku na nožky 120“ = jeden příkaz, jeden krok
// Zpět. Kusy mění cabinet.setCorpus (stejná pravidla), společný sokl dostane polohu podle nového druhu.
import { PLINTH_STYLES, type PlinthStyle } from '../../cabinet/types.ts';
import { plinthFindings, plinthMembers } from '../../furniture-assembly/plinth-legs.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { LEG_HEIGHT } from '../../cabinet/legs.ts';
import { cabinetSetCorpus } from '../cabinet/edit.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assemblyOf, GROUP } from './shared.ts';

/** Společný sokl bez ručního zapuštění (nový druh) a výšky (nová výška) – počítá se zase z kusů. */
function freed(m: Model, assemblyId: Id, style: boolean, height: boolean): Model {
  const cabinets = { ...m.cabinets };
  for (const c of Object.values(m.cabinets)) {
    if (c.shared?.assemblyId !== assemblyId || c.shared.kind !== 'plinth') continue;
    const { overhang, height: h, ...rest } = c.shared.params;
    const params = {
      ...rest,
      ...(!style && overhang !== undefined && { overhang }),
      ...(!height && h !== undefined && { height: h }),
    };
    cabinets[c.id] = { ...c, shared: { ...c.shared, params } };
  }
  return { ...m, cabinets };
}

export const assemblySetPlinthStyle = defineCommand<{ id: Id; style?: PlinthStyle; height?: number }>({
  name: 'assembly.setPlinthStyle',
  label: 'Druh soklu sestavy',
  description:
    'Nastaví druh soklu (style: recessed = zapuštěný v líci korpusu, flush = předsazený v líci čel, legs = na ' +
    'nožkách s lištou 50 mm za čely) a výšku soklu (height, mm) všem skříním sestavy id na podlaze najednou. ' +
    'Výška skříní zůstane celková. Spotřebič bez soklu (myčka) a stoly vynechá. Bez style jen sjednotí výšku, ' +
    'bez height nechá výšky (skříň bez soklu dostane 100). Společný sokl se přepočte podle nového druhu.',
  group: GROUP,
  examples: [{ id: 'ASSEMBLY_1', style: 'legs', height: 120 }],
  params: S.object(
    {
      id: S.id,
      style: S.enumOf(PLINTH_STYLES, 'druh soklu; chybí = beze změny'),
      height: S.number('výška soklu / nožek (mm); chybí = beze změny', { minimum: 1 }),
    },
    ['id'],
  ),
  run(model, p, ctx) {
    const a = assemblyOf(model, p.id);
    if (!p.style && p.height === undefined) fail('invalid-params', 'Zadej style nebo height');
    const list = plinthMembers(model, a);
    if (!list.length) fail('invalid', `Sestava ${a.mark} nemá skříň na podlaze, která by měla sokl`);
    let m = freed(model, a.id, !!p.style, p.height !== undefined);
    for (const c of list) {
      const plinth = p.height ?? (c.corpus?.plinth || LEG_HEIGHT);
      m = cabinetSetCorpus.run(
        m,
        { cabinetId: c.id, plinth, ...(p.style && { plinthStyle: p.style }) },
        ctx,
      ).model;
    }
    // Hlášky až z hotového stavu (cestou by výšky kusů chvíli nesouhlasily), každá jednou.
    const after = list.flatMap((c) => plinthFindings(m, m.cabinets[c.id] ?? c).map((x) => x.message));
    const notes = [...new Set(after)];
    return notes.length ? { model: m, notes } : { model: m };
  },
});
