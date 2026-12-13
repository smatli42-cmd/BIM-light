// Účel řezu podle oboru (pokyn uživatele 2026-12-13; Revit Discipline / View type): stavební, nábytek,
// zařizovací předměty. Značka řezu tím přejde do jiné podkategorie Anotace › Značky řezů a v Obsahu do jiné
// skupiny řezů; model se nemění.
import type { Id } from '../../ids/index.ts';
import { SECTION_PURPOSES, type SectionPurpose } from '../../style/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { putSection, sectionOf } from './section.ts';

export const sectionSetPurpose = defineCommand<{ sectionIds: Id[]; purpose: SectionPurpose }>({
  name: 'section.setPurpose',
  label: 'Účel řezu',
  description:
    'Nastaví účel řezů a pohledů podle oboru: building = stavební, furniture = nábytek (výkresy pro ' +
    'truhláře), fixtures = zařizovací předměty. Značka řezu přejde do podkategorie Anotace › Značky řezů › ' +
    'Stavební řezy / Řezy nábytku / Řezy zařizovacích předmětů (vrstvy ji skryjí po stylech) a řez v Obsahu ' +
    'do skupiny podle účelu.',
  group: 'Řezy a pohledy',
  params: S.object(
    {
      sectionIds: { type: 'array', items: S.id, minItems: 1 },
      purpose: S.enumOf(SECTION_PURPOSES, 'building | furniture | fixtures'),
    },
    ['sectionIds', 'purpose'],
  ),
  run(model, p) {
    let m = model;
    for (const id of p.sectionIds) {
      const { purpose: _old, ...s } = sectionOf(m, id);
      m = putSection(m, p.purpose === 'building' ? s : { ...s, purpose: p.purpose });
    }
    return { model: m };
  },
});
