// Řetězové kóty skříní v pohledu a řezu jako vlastnost pohledu (rozhodnutí uživatele 2026-12-11 – 5: výchozí jen hlavní).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { drawingOfPiece, pieceSections } from '../../piece-drawing/names.ts';
import { S } from '../schema.ts';
import { putSection } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP } from './shared.ts';

function withChains(m: Model, sectionId: Id, chains: boolean): Model {
  const s = m.sections[sectionId] ?? fail('not-found', 'Řez / pohled neexistuje');
  const { cabinetChains: _old, ...rest } = s;
  return putSection(m, chains ? { ...rest, cabinetChains: true } : rest);
}

export const cabinetSetViewChains = defineCommand<{
  sectionId?: Id;
  cabinetId?: Id;
  chains: boolean;
}>({
  name: 'cabinet.setViewChains',
  label: 'Kóty skříní po dílcích',
  description:
    'Vlastnost pohledu / řezu: chains = automatické kóty skříní i po dílcích (řetěz dílců a řetěz čel s „1/n“ ' +
    'u stejného dělení); false = jen hlavní kóty (výchozí, rozhodnutí uživatele 2026-12-11). Místo sectionId jde ' +
    'zadat cabinetId: všechny pohledy a řezy výkresu této skříně (nejdřív pieceDrawing.create).',
  group: GROUP,
  params: S.object(
    {
      sectionId: { ...S.id, description: 'pohled nebo řez' },
      cabinetId: { ...S.id, description: 'skříň: všechny pohledy a řezy jejího výkresu kusu' },
      chains: { type: 'boolean' },
    },
    ['chains'],
  ),
  run(model, { sectionId, cabinetId, chains }) {
    if (!!sectionId === !!cabinetId) fail('invalid-params', 'Zadej sectionId, nebo cabinetId');
    if (sectionId) return { model: withChains(model, sectionId, chains) };
    const c = cabinetOf(model, cabinetId as Id);
    const d = drawingOfPiece(model, c.id);
    if (!d) fail('not-found', 'Skříň nemá výkres kusu – nejdřív ho založ (pieceDrawing.create)');
    const ids = pieceSections(model, d.id).map((s) => s.id);
    return { model: ids.reduce((m, id) => withChains(m, id, chains), model) };
  },
});
