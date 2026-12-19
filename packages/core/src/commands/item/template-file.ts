// Export a import jedné vlastní šablony předmětu jako .json (navrh-p2b-sablony 9, PS8; Revit Uložit rodinu /
// Načíst rodinu). Import ověří soubor jako itemTemplate.create; shoda názvu se stejným obsahem použije
// šablonu projektu, s jiným obsahem založí „Název (2)“. Parametrické profily ze souboru se spárují podle
// názvu a tvaru, jinak se založí.
import { sameContent } from '../../clipboard/remap.ts';
import type { Id } from '../../ids/index.ts';
import type { CustomTemplateDef } from '../../item-template/custom-types.ts';
import { readTemplateFile, type FileProfile } from '../../item-template/file.ts';
import { withProfileIds } from '../../item-template/profiles-used.ts';
import type { Model } from '../../model/types.ts';
import { freeProfileName, putProfile } from '../profile/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { addTemplate } from './template.ts';
import { GROUP } from './shared.ts';

/** Profil projektu se stejným názvem a tvarem, jinak nový (název volný). */
function profileFor(m: Model, f: FileProfile, ctx: CommandContext): { model: Model; id: Id } {
  const same = Object.values(m.profiles).find((p) => p.name === f.name && sameContent(p.shape, f.shape));
  if (same) return { model: m, id: same.id };
  const id = ctx.newId();
  return { model: putProfile(m, { id, name: freeProfileName(m, f.name), shape: f.shape }), id };
}

/** Šablona projektu se stejným názvem a obsahem (opakovaný import nic nepřidá). */
function sameTemplate(m: Model, d: CustomTemplateDef): Id | undefined {
  return Object.values(m.itemTemplates).find((t) => {
    const { id: _id, ...rest } = t;
    return t.name === d.name.trim() && sameContent(rest, { ...d, name: d.name.trim() });
  })?.id;
}

export const itemTemplateImport = defineCommand<{ file: unknown }>({
  name: 'itemTemplate.import',
  label: 'Importovat šablonu předmětu',
  description:
    'Načte šablonu předmětu ze souboru .json (obsah jako text nebo objekt z itemTemplate.export). Soubor se ' +
    'jen čte jako data a ověří jako itemTemplate.create; chyba = česká hláška s cestou, nic se nezaloží. ' +
    'Stejný název a obsah = použije se šablona projektu; stejný název, jiný obsah = „Název (2)“. Vrací id šablony.',
  group: GROUP,
  params: S.object({ file: { description: 'obsah souboru (text JSON nebo objekt)' } }, ['file']),
  run(model, p, ctx) {
    const text = typeof p.file === 'string' ? p.file : JSON.stringify(p.file ?? null);
    const read = readTemplateFile(text);
    if (!read.ok) fail('invalid-params', read.error);
    const map = new Map<Id, Id>();
    let m = model;
    for (const f of read.value.profiles) {
      const r = profileFor(m, f, ctx);
      m = r.model;
      map.set(f.id, r.id);
    }
    const def = withProfileIds(read.value.template, map);
    const existing = sameTemplate(model, def);
    if (existing)
      return {
        model,
        created: [existing],
        notes: [`Šablona ${def.name} už v projektu je – použita stávající`],
      };
    const r = addTemplate(m, def, ctx.newId());
    return { model: r.model, created: [r.id], ...(r.notes.length && { notes: r.notes }) };
  },
});
