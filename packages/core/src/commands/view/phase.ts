// Filtr rekonstrukce pohledu (fáze; vzor Arditu – Nastavení pohledu, 2026-11-26): stávající stav,
// bourací práce, plánovaný stav, nový stav, srovnávací, nebo vše. Platí vedle grafických přepisů.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { PHASE_ALL } from '../../view/effective.ts';
import { putView } from '../../model/update.ts';
import { editableViewOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const viewSetPhaseFilter = defineCommand<{ viewId: Id; filterId: Id | null }>({
  name: 'view.setPhaseFilter',
  label: 'Filtr rekonstrukce',
  description:
    'Nastaví pohledu filtr rekonstrukce (fázi): id předvolby fáze z view.info (phaseFilters), null = podle ' +
    'stylu (výchozí fáze stylu, bez ní vše), "all" = vše i proti stylu. Stav prvků (stávající / bourání / nový) se nastavuje u prvku. Grafické přepisy ' +
    'pohledu zůstávají.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, filterId: { oneOf: [S.id, { type: 'null' }] } }, ['viewId', 'filterId']),
  run(model, p) {
    const view = editableViewOf(model, p.viewId);
    checkPhaseFilter(model, p.filterId);
    return { model: putView(model, { ...view, phaseFilterId: p.filterId }) };
  },
});

/** Platná hodnota filtru rekonstrukce pohledu: null / chybí (podle stylu), `PHASE_ALL`, nebo předvolba fáze. */
export function checkPhaseFilter(model: Model, id: Id | null | undefined): void {
  if (id === null || id === undefined || id === PHASE_ALL) return;
  if (model.display.overrideCombinations[id]?.phase !== true)
    fail('not-found', `Předvolba fáze ${id} neexistuje`);
}
