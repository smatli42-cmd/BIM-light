// Označení a účel řezu. Účel podle oboru (pokyn uživatele 2026-12-13; Revit Discipline / View type): stavební, nábytek,
// zařizovací předměty. Značka řezu tím přejde do jiné podkategorie Anotace › Značky řezů a v Obsahu do jiné
// skupiny řezů; model se nemění.
import type { Id } from '../../ids/index.ts';
import { nextMarkFor, withMark } from '../../section/marks.ts';
import { SECTION_PURPOSES, type SectionPurpose } from '../../style/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putSection, sectionOf } from './section.ts';

export const sectionSetPurpose = defineCommand<{ sectionIds: Id[]; purpose: SectionPurpose }>({
  name: 'section.setPurpose',
  label: 'Účel řezu',
  description:
    'Nastaví účel řezů a pohledů podle oboru: building = stavební, furniture = nábytek (výkresy pro ' +
    'truhláře), fixtures = zařizovací předměty. Značka řezu přejde do podkategorie Anotace › Značky řezů › ' +
    'Stavební řezy / Řezy nábytku / Řezy zařizovacích předmětů (vrstvy ji skryjí po stylech) a řez v Obsahu ' +
    'do skupiny podle účelu. Řez dostane další volné označení nové řady (stavební A, B…, nábytek N1…, ' +
    'zařizovací Z1…); výchozí název „Řez X“ jde s ním.',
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
      const old = sectionOf(m, id);
      if ((old.purpose ?? 'building') === p.purpose) continue;
      const { purpose: _old, ...s } = old;
      const moved = p.purpose === 'building' ? s : { ...s, purpose: p.purpose };
      const mark = old.kind === 'section' ? nextMarkFor(m, old.kind, p.purpose, id) : old.mark;
      m = putSection(m, withMark(moved, mark));
    }
    return { model: m };
  },
});

export const sectionSetMark = defineCommand<{ sectionId: Id; mark: string }>({
  name: 'section.setMark',
  label: 'Označení řezu',
  description:
    'Přepíše označení řezu nebo pohledu (písmeno ve značce, „A“, „N1“…). Výchozí název „Řez X“ jde s ním, ' +
    'vlastní název zůstane. Stejné označení v téže řadě (stejný účel) je dovolené, ale dotaz section.list ' +
    'ho hlásí v duplicateMark – stavební řezy mají jít za sebou bez opakování.',
  group: 'Řezy a pohledy',
  params: S.object({ sectionId: S.id, mark: { type: 'string' } }, ['sectionId', 'mark']),
  run(model, p) {
    const s = sectionOf(model, p.sectionId);
    const mark = p.mark.trim();
    if (!mark) fail('invalid', 'Označení řezu nesmí být prázdné');
    return { model: putSection(model, withMark(s, mark)) };
  },
});
