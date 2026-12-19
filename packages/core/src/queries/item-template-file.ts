// Export vlastní šablony předmětu do souboru .json (navrh-p2b-sablony 9, PS8). Dotaz jen sestaví obsah;
// uložení na disk dělá aplikace přes Platform (základ 13), AI obsah předá dál itemTemplate.import.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { templateFile, templateFileName, type TemplateFile } from '../item-template/file.ts';
import { defineQuery } from './types.ts';

export const itemTemplateExport = defineQuery<
  { templateId: string },
  { fileName: string; file: TemplateFile }
>({
  name: 'itemTemplate.export',
  label: 'Export šablony předmětu',
  description:
    'Obsah souboru .json s jednou vlastní šablonou předmětu (format bim-light/item-template, verze, šablona ' +
    'bez id, parametrické profily, které používá) a navržený název souboru. Šablona s kresleným profilem ' +
    'do souboru nejde – přenes ji schránkou. Obsah načte itemTemplate.import v jiném projektu.',
  group: 'Nábytek',
  params: S.object({ templateId: S.id }, ['templateId']),
  run: (m, p) => {
    const t =
      m.itemTemplates?.[p.templateId] ?? fail('not-found', `Šablona předmětu ${p.templateId} neexistuje`);
    const r = templateFile(t, m.profiles);
    if (!r.ok) fail('invalid-params', r.error);
    return { fileName: templateFileName(t.name), file: r.value };
  },
});
