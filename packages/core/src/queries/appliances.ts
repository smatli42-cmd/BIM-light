// Dotaz na spotřebiče (STAV-nabytek-spotrebice S1 7, S2 3): kusy s druhem, typem, výrobcem, rozměrem, nikou,
// přípojkami, místností, skříní a hláškou niky – AI vidí totéž co info box a výkaz Spotřebiče (základ 15).
import { allApplianceFacts } from '../appliance/facts.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const applianceList = defineQuery<{ storeyId?: string; cabinetId?: string }, unknown>({
  name: 'appliance.list',
  label: 'Spotřebiče',
  description:
    'Vestavné spotřebiče: id, druh kind (název šablony) a template, označení typu mark, název, výrobce maker, ' +
    'kód code, rozměry width / depth / height, nika niche (š × v × h, min–max), čelo front, přípojky, ' +
    'podlaží, místnost room, skříň cabinet („A03, přihrádka 2“) a cabinetId, host = vazba na přihrádku a ' +
    'nicheMessage = hláška, když se spotřebič do niky přihrádky nevejde (null = sedí).',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, cabinetId: S.id }, []),
  run: (m: Model, p) =>
    allApplianceFacts(m)
      .filter(
        (f) => (!p.storeyId || f.storeyId === p.storeyId) && (!p.cabinetId || f.cabinetId === p.cabinetId),
      )
      .map((f) => ({ ...f, mount: m.items[f.id]?.mount ?? { kind: 'free' } })),
});
