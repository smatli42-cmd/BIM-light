// Seznam dílců skříně (nábytek N1b): pozice, název, materiál, dekor, hrana, rozměry přířezu, počet a ořez
// šikminou – stejné řádky jako tabulka v info boxu (základ 15: AI vidí totéž co UI).
import { allCabinets } from '../cabinet/draw-view.ts';
import { cabinetFittings, cabinetHandles } from '../cabinet/handles.ts';
import { cabinetParts } from '../cabinet/parts.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const cabinetPartsQuery = defineQuery<{ cabinetId?: string; storeyId?: string }, unknown>({
  name: 'cabinet.parts',
  label: 'Seznam dílců skříně',
  description:
    'Seznam dílců skříní pro výrobu: pro každou skříň (id, mark, name) řádky position, name, role, ' +
    'material, decor, edge, length × width × thickness (přířez, mm), count (stejné dílce sečtené), clipped ' +
    '(dílec seříznutý šikminou střechy) a boardIds; fittings = kování (úchytky: name, kind, length, count); ' +
    'handles = úchytky po čelech (frontId, kind, box = kvádr v lokální soustavě skříně: x, y, z, dx, dy, dz).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id, storeyId: S.id }, []),
  run: (m: Model, p) =>
    allCabinets(m)
      .filter((c) => (!p.cabinetId || c.id === p.cabinetId) && (!p.storeyId || c.storeyId === p.storeyId))
      .map((c) => ({
        id: c.id,
        mark: c.mark,
        name: c.name,
        parts: cabinetParts(m, c),
        fittings: cabinetFittings(c, m),
        handles: cabinetHandles(c).map((h) => ({ frontId: h.frontId, kind: h.kind, box: h.box })),
      })),
});
