// Dotazy na vlastní šablony předmětů (navrh-p2b-sablony 6.2, PS2): definice, výpočet pro míry (předem, bez
// zápisu) a kde je šablona použitá. AI s nimi ladí šablonu, než ji uloží (základ 15).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { furnitureMarks } from '../furniture/marks.ts';
import type { CustomTemplate, CustomTemplateDef } from '../item-template/custom-types.ts';
import { evaluateTemplate } from '../item-template/evaluate-template.ts';
import { flexTemplate } from '../item-template/flex.ts';
import { templateLanguage } from '../item-template/language.ts';
import type { PartSolid } from '../item-template/parts.ts';
import { underNote } from '../item-template/seating.ts';
import { sheetContours } from '../item-template/sheet-contour.ts';
import { triangleCount } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const templateIn = (m: Model, id: string): CustomTemplate =>
  m.itemTemplates?.[id] ?? fail('not-found', `Šablona předmětu ${id} neexistuje`);

/** Díl pro AI: síť se nevypisuje, jen počet trojúhelníků. */
function partNumbers({ mesh, skin: _skin, ...p }: PartSolid) {
  return mesh ? { ...p, triangles: triangleCount(mesh) } : p;
}

export const itemTemplateLanguage = defineQuery<Record<string, never>, unknown>({
  name: 'itemTemplate.language',
  label: 'Jazyk šablon předmětů (pro AI)',
  description:
    'Popis jazyka vlastních šablon předmětů: vzorce a funkce, míry, vztahy, kontroly, díly a tvary, osy, ' +
    'obrys z výkresu PDF ($sheet), uložení, limity, postup a vzorová šablona (konferenční stolek s policí). ' +
    'Zavolej jako první, než složíš definici pro itemTemplate.evaluate / create.',
  group: 'Nábytek',
  params: S.object({}, []),
  run: () => templateLanguage(),
});

export const itemTemplateGet = defineQuery<{ id: string }, unknown>({
  name: 'itemTemplate.get',
  label: 'Šablona předmětu',
  description:
    'Celá definice vlastní šablony předmětu (míry, vztahy, kontroly, role, díly) – podklad pro update.',
  group: 'Nábytek',
  params: S.object({ id: S.id }, ['id']),
  run: (m, p) => templateIn(m, p.id),
});

export const itemTemplateEvaluate = defineQuery<
  { id?: string; definition?: CustomTemplateDef; params?: Record<string, unknown> },
  unknown
>({
  name: 'itemTemplate.evaluate',
  label: 'Výpočet šablony předmětu',
  description:
    'Spočítá vlastní šablonu (uloženou id, nebo neuloženou definition) pro míry params (chybějící = ' +
    'výchozí): values (míry a odvozené hodnoty), parts (díly na čísla: part, name, role, x, y, z, dx, dy, ' +
    'dz, r, cut = výřez, void = odečítaný díl, u oblých tvarů a dílů po odečtení triangles = počet trojúhelníků), envelope (w × d × h), adjusted (míry upravené na rozsah), issues (chyby s cestou ' +
    'a znakem), failed (nesplněné kontroly), notes (otvory obrysu z výkresu, odečítaný díl se ničeho nedotýká, předmět s výřezem v desce nemá osazení), seating (výšky osazení nad deskou v mm). Nic neukládá.',
  group: 'Nábytek',
  params: S.object(
    {
      id: S.id,
      definition: { type: 'object', description: 'neuložená definice (tvar jako itemTemplate.create)' },
      params: { type: 'object', description: 'míry, chybějící = výchozí' },
    },
    [],
  ),
  run: (m, p) => {
    const raw = p.definition ?? (p.id ? templateIn(m, p.id) : fail('invalid-params', 'id nebo definition'));
    const { def: d, notes: sheet } = sheetContours(raw);
    const e = evaluateTemplate(d, p.params ?? {}, m.profiles);
    const under = underNote(d, e.solids, e.seating?.rim);
    const notes = [...sheet, ...(e.notes ?? []), ...(under ? [under] : [])];
    return {
      ...(notes.length && { notes }),
      values: e.values,
      parts: e.solids.map(partNumbers),
      envelope: e.envelope,
      ...(e.seating && { seating: e.seating }),
      adjusted: e.adjusted,
      issues: e.issues,
      failed: e.failed,
    };
  },
});

export const itemTemplateFlex = defineQuery<{ id?: string; definition?: CustomTemplateDef }, unknown>({
  name: 'itemTemplate.flex',
  label: 'Zkouška rozsahů šablony předmětu',
  description:
    'Přepočítá vlastní šablonu (id, nebo neuloženou definition) v mezích měr: každá míra zvlášť na min, ' +
    'výchozí a max (ano/ne 0 a 1, volby každá), pak vše na min a vše na max. Vrací ok, tried (počet ' +
    'případů) a failed [{ label, params, problems }] – chyba vzorce, nekladný rozměr, nesplněná kontrola, ' +
    'díl pod podlahou u volně stojícího předmětu. Nic neukládá.',
  group: 'Nábytek',
  params: S.object(
    {
      id: S.id,
      definition: { type: 'object', description: 'neuložená definice (tvar jako itemTemplate.create)' },
    },
    [],
  ),
  run: (m, p) => {
    const d = p.definition ?? (p.id ? templateIn(m, p.id) : fail('invalid-params', 'id nebo definition'));
    return flexTemplate(sheetContours(d).def, m.profiles);
  },
});

export const itemTemplateUsage = defineQuery<{ id: string }, unknown>({
  name: 'itemTemplate.usage',
  label: 'Použití šablony předmětu',
  description:
    'Typy podle vlastní šablony (id, mark, name) a jejich kusy (id, označení N…, stale = chyba po změně).',
  group: 'Nábytek',
  params: S.object({ id: S.id }, ['id']),
  run: (m, p) => {
    templateIn(m, p.id);
    const marks = furnitureMarks(m);
    const types = Object.values(m.itemTypes).filter((t) => 'custom' in t.source && t.source.custom === p.id);
    return types.map((t) => ({
      id: t.id,
      mark: t.mark,
      name: t.name,
      items: Object.values(m.items)
        .filter((it) => it.typeId === t.id)
        .map((it) => ({
          id: it.id,
          mark: marks.get(it.id) ?? null,
          ...(it.stale && { stale: it.stale.message }),
        })),
    }));
  },
});
