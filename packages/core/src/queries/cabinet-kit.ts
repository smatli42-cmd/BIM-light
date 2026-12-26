// Míry lavice, recepčního pultu a kusů z volných dílců (menu nábytku E4) – co ukazuje menu a co jde změnit
// příkazem cabinet.setKit (základ 15).
import { allCabinets } from '../cabinet/draw-view.ts';
import { kitState } from '../cabinet/kit-state.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const cabinetKitQuery = defineQuery<{ cabinetId?: string }, unknown>({
  name: 'cabinet.kit',
  label: 'Míry lavice a pultu',
  description:
    'Lavice, recepční pulty a kusy z volných dílců (police na konzolích, volná deska): id, mark, name a kind bench ' +
    '(width, depth, seatHeight = sed i s pěnou, backrest, backHeight, storage open / drawers / doors, null = ručně ' +
    'upravené přihrádky), counter (width, depth, workHeight, ledgeHeight, ledgeDepth) nebo parts (width, depth, ' +
    'height). Mění je cabinet.setKit.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, []),
  run: (m: Model, p) =>
    allCabinets(m)
      .filter((c) => !p.cabinetId || c.id === p.cabinetId)
      .flatMap((c) => {
        const state = kitState(m, c);
        return state ? [{ id: c.id, mark: c.mark, name: c.name, ...state }] : [];
      }),
});
