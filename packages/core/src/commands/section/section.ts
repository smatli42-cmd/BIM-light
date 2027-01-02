// Příkazy řezu a pohledu (rozhodnutí 19, základy 6, 15): nový řez, úprava, posun, přejmenování, smazání.
// Řez je pohled – model (prvky) se nemění; značka řezu v půdorysu je jeho anotace (základ 28).
import { add, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { SECTION_KINDS, type Section, type SectionKind } from '../../section/types.ts';
import { S } from '../schema.ts';
import { rebaseAnnotations } from '../../section/rebase.ts';
import { withMark } from '../../section/marks.ts';
import { checkPhaseFilter } from '../view/phase.ts';
import { withStyle } from '../../view/by-style.ts';
import { styleNotes } from '../view/style-notes.ts';
import { defineCommand, fail } from '../types.ts';
import { checkSection, newSection, pointsFrom, SECTION_PROPS, type SectionShape } from './shape.ts';

export const sectionOf = (m: Model, id: Id): Section =>
  m.sections[id] ?? fail('not-found', `Řez ${id} neexistuje`);
export const putSection = (m: Model, s: Section): Model => ({ ...m, sections: { ...m.sections, [s.id]: s } });

type CreateParams = SectionShape & { name?: string; kind?: SectionKind; phaseFilterId?: Id | null };

export const sectionCreate = defineCommand<CreateParams>({
  name: 'section.create',
  label: 'Řez',
  description:
    'Vytvoří řez z čáry v půdorysu: points (2 body = rovný, víc = zalomený), nebo start a end (mm). ' +
    'direction = kam se díváme (left = doleva od směru čáry, výchozí), depth = hloubka pohledu (null = ' +
    'neomezená, výchozí), farClip = vzdálená oblast od (null = vypnuto), presetId = styl řezu (přepíše ' +
    'hloubku a vzdálenou oblast), annotationLayerId = vrstva značky (výchozí Řezy a pohledy), range = ' +
    'rozsah výšky (null = celá budova), scale = měřítko (výchozí 100), mark = písmeno (výchozí další A, B…), ' +
    'name = název (výchozí „Řez A“). Značka řezu se kreslí v půdorysech protnutých podlaží. kind = ' +
    'elevation vytvoří jeden pohled (fasádu): jen rovná čára, nic neprořízne, označení další číslo 1, 2…, ' +
    'název podle světové strany fasády (Pohled jižní…). phaseFilterId = filtr rekonstrukce jako v section.update ' +
    '(výchozí null = podle stylu).',
  group: 'Řezy a pohledy',
  icon: 'section',
  params: S.object(
    {
      ...SECTION_PROPS,
      name: { type: 'string' },
      kind: S.enumOf(SECTION_KINDS, 'section = řez (výchozí), elevation = pohled (fasáda)'),
      phaseFilterId: { oneOf: [S.id, { type: 'null' }] },
    },
    [],
  ),
  run(model, p, ctx) {
    const { kind = 'section', ...shape } = p;
    checkPhaseFilter(model, p.phaseFilterId);
    const s = newSection(model, ctx.newId(), kind, shape);
    return { model: putSection(model, s), created: [s.id] };
  },
});

type UpdateParams = SectionShape & { sectionId: Id; phaseFilterId?: Id | null };

export const sectionUpdate = defineCommand<UpdateParams>({
  name: 'section.update',
  label: 'Upravit řez',
  description:
    'Změní řez nebo pohled: čáru (points, nebo jen krajní body start / end), směr pohledu, hloubku, ' +
    'vzdálenou oblast, styl řezu (presetId), vrstvu značky, rozsah výšky, měřítko, styl zobrazení (místní ' +
    'úpravy zůstanou u původního stylu a vrátí se s ním), označení, filtr rekonstrukce (phaseFilterId, null = podle stylu, "all" = vše). Obrácený směr (direction) překlopí i kóty, značky ' +
    'a 2D kresbu řezu, texty zůstanou čitelné. Chybějící parametr zůstane.',
  group: 'Řezy a pohledy',
  params: S.object(
    { sectionId: S.id, ...SECTION_PROPS, phaseFilterId: { oneOf: [S.id, { type: 'null' }] } },
    ['sectionId'],
  ),
  run(model, p) {
    const s = sectionOf(model, p.sectionId);
    if (s.piece && (p.points || p.start || p.end || p.direction))
      fail('invalid', 'Čáru pohledu určuje kus – polohu řezu mění pieceDrawing.setCut');
    checkPhaseFilter(model, p.phaseFilterId);
    const { sectionId: _id, start: _s, end: _e, points: _p, ...patch } = p;
    const restyled = p.styleId !== undefined && p.styleId !== s.styleId;
    const next: Section = {
      ...(restyled ? withStyle(s, p.styleId ?? s.styleId) : s),
      ...patch,
      mark: s.mark,
      points: pointsFrom(p, s.points),
    };
    const done = checkSection(model, p.mark ? withMark(next, p.mark.trim()) : next);
    const notes = styleNotes(model, s, done);
    return { model: rebaseAnnotations(putSection(model, done), s, done), ...(notes.length && { notes }) };
  },
});

/** Řez posunutý o vektor; jeho kresba, značky a kóty zůstanou u konstrukce (revize 33-1). */
export function movedSection(model: Model, s: Section, v: Vec2): Model {
  const next = checkSection(model, { ...s, points: s.points.map((q) => add(q, v)) });
  return rebaseAnnotations(putSection(model, next), s, next);
}

export const sectionMove = defineCommand<{ sectionId: Id; delta: Vec2 }>({
  name: 'section.move',
  label: 'Posunout řez',
  description:
    'Posune celou čáru řezu o vektor delta (mm); směr, hloubka a ostatní zůstanou. Kresba, značky a kóty řezu ' +
    'zůstanou u konstrukce, i když se čára posune po své délce.',
  group: 'Řezy a pohledy',
  params: S.object({ sectionId: S.id, delta: S.point }, ['sectionId', 'delta']),
  run(model, p) {
    const s = sectionOf(model, p.sectionId);
    if (s.piece) fail('invalid', 'Čáru pohledu určuje kus – polohu řezu mění pieceDrawing.setCut');
    return { model: movedSection(model, s, p.delta) };
  },
});

export const sectionRename = defineCommand<{ sectionId: Id; name: string }>({
  name: 'section.rename',
  label: 'Přejmenovat řez',
  description: 'Změní název řezu nebo pohledu (zobrazuje se v Obsahu a v záhlaví okna řezu).',
  group: 'Řezy a pohledy',
  params: S.object({ sectionId: S.id, name: { type: 'string' } }, ['sectionId', 'name']),
  run(model, p) {
    const s = sectionOf(model, p.sectionId);
    return {
      model: putSection(
        model,
        checkSection(model, {
          ...s,
          name: p.name.trim(),
          ...(s.piece && { piece: { ...s.piece, named: true } }),
        }),
      ),
    };
  },
});

/** Smaže řezy se vším, co jim patří (kóty, popisy skladby, 2D kresba, značky) – pro obě cesty mazání. */
export function removeSections(model: Model, ids: readonly Id[]): Model {
  if (!ids.length) return model;
  const gone = new Set(ids);
  const keep = <T>(rec: Readonly<Record<Id, T>>, of: (x: T) => Id | undefined) =>
    Object.fromEntries(Object.entries(rec).filter(([, x]) => !gone.has(of(x) ?? '')));
  return {
    ...model,
    sections: omitIds(model.sections, [...gone]),
    levelDims: keep(model.levelDims, (d) => d.sectionId),
    sectionDims: keep(model.sectionDims, (d) => d.sectionId),
    compositionTags: keep(model.compositionTags, (t) => t.sectionId),
    drafts: keep(model.drafts, (d) => (d.owner.kind === 'section' ? d.owner.sectionId : undefined)),
    // Značky 2D řezu zanikají s ním (navrh-znacky-2d, vlastník řez).
    symbols: keep(model.symbols, (s) => (s.owner.kind === 'section' ? s.owner.sectionId : undefined)),
  };
}

export const sectionDelete = defineCommand<{ sectionId: Id }>({
  name: 'section.delete',
  label: 'Smazat řez',
  description: 'Smaže řez nebo pohled i se značkou v půdorysu a jeho výškovými kótami (model se nemění).',
  group: 'Řezy a pohledy',
  params: S.object({ sectionId: S.id }, ['sectionId']),
  run(model, p) {
    sectionOf(model, p.sectionId);
    return { model: removeSections(model, [p.sectionId]) };
  },
});
